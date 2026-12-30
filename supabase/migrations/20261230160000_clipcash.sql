-- CLIPCASH: FANS SUPPORT A CREATOR
--
-- The money goes from the fan to the creator in their own UPI apps. FragBeats
-- never holds, sees or checks it. This only shows the UPI ID, and keeps what
-- fans say they sent until the creator confirms it.

create table private.clipcash_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  upi_id text not null check (upi_id ~ '^[a-z0-9._-]{2,64}@[a-z][a-z0-9]{1,30}$'),
  payee_name text not null check (char_length(payee_name) between 2 and 50),
  is_on boolean not null default true,
  adult_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Kept apart, so deleting the UPI ID does not lift a block.
create table private.clipcash_blocks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table private.clipcash_supports (
  id bigint generated always as identity primary key,
  creator_id uuid not null references auth.users (id) on delete cascade,
  fan_id uuid references auth.users (id) on delete set null,
  clip_id bigint references public.clips (id) on delete set null,
  amount integer not null check (amount between 1 and 2000),
  message text not null default '' check (char_length(message) <= 140),
  hidden boolean not null default false,
  status text not null default 'waiting' check (status in ('waiting', 'confirmed', 'declined')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  changed boolean not null default false
);
create index clipcash_supports_creator_idx on private.clipcash_supports (creator_id, created_at desc);
create index clipcash_supports_fan_idx on private.clipcash_supports (fan_id, created_at desc);
create index clipcash_supports_clip_idx on private.clipcash_supports (clip_id);
-- One open claim for each fan and clip.
create unique index clipcash_one_waiting_idx on private.clipcash_supports (fan_id, clip_id)
  where status = 'waiting';

create function private.clipcash_open(p_creator uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.clipcash_accounts where user_id = p_creator and is_on)
    and not exists (select 1 from private.clipcash_blocks where user_id = p_creator)
$$;


-- THE CREATOR

create function public.save_clipcash(p_upi text, p_name text, p_adult boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or exists (select 1 from private.clipcash_blocks where user_id = v_user) then
    raise insufficient_privilege using message = 'Not allowed';
  end if;
  if p_adult is not true then
    raise check_violation using message = 'ClipCash is for people aged 18 or over';
  end if;

  insert into private.clipcash_accounts (user_id, upi_id, payee_name)
  values (v_user, lower(trim(p_upi)), trim(p_name))
  on conflict (user_id) do update
    set upi_id = excluded.upi_id, payee_name = excluded.payee_name, is_on = true, adult_at = now();
end
$$;

create function public.set_clipcash(p_on boolean) returns void
language sql security definer set search_path = ''
as $$
  update private.clipcash_accounts set is_on = p_on where user_id = auth.uid()
$$;

create function public.delete_clipcash() returns void
language sql security definer set search_path = ''
as $$
  delete from private.clipcash_accounts where user_id = auth.uid()
$$;

create function public.get_my_clipcash() returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object(
    'account', (
      select json_build_object('upi_id', upi_id, 'payee_name', payee_name, 'is_on', is_on)
      from private.clipcash_accounts where user_id = auth.uid()
    ),
    'blocked', exists (select 1 from private.clipcash_blocks where user_id = auth.uid()),
    'total', (
      select coalesce(sum(amount), 0) from private.clipcash_supports
      where creator_id = auth.uid() and status = 'confirmed'
    ),
    -- The last eight weeks, from Monday, India time.
    'weeks', (
      select json_agg(json_build_object('starts_on', w.starts_on, 'amount', w.amount) order by w.starts_on)
      from (
        select d::date as starts_on, coalesce(sum(s.amount), 0) as amount
        from generate_series(public.challenge_week() - 49, public.challenge_week(), interval '7 days') d
        left join private.clipcash_supports s on s.creator_id = auth.uid() and s.status = 'confirmed'
          and date_trunc('week', s.created_at at time zone 'Asia/Kolkata')::date = d::date
        group by d
      ) w
    ),
    'clips', (
      select coalesce(json_agg(item order by item.amount desc, item.id desc), '[]')
      from (
        select c.id, c.title, sum(s.amount) as amount, count(*) as supports
        from private.clipcash_supports s join public.clips c on c.id = s.clip_id
        where s.creator_id = auth.uid() and s.status = 'confirmed'
        group by c.id order by sum(s.amount) desc, c.id desc limit 10
      ) item
    ),
    'supports', (
      select coalesce(json_agg(item order by item.waiting desc, item.id desc), '[]')
      from (
        select s.id, s.amount, s.message, s.hidden, s.status, s.status = 'waiting' as waiting, s.created_at,
          s.status <> 'waiting' and not s.changed and s.decided_at > now() - interval '1 day' as can_change,
          s.clip_id, c.title, p.username
        from private.clipcash_supports s
        left join public.clips c on c.id = s.clip_id
        left join public.profiles p on p.user_id = s.fan_id
        where s.creator_id = auth.uid()
        order by s.status = 'waiting' desc, s.id desc limit 100
      ) item
    )
  )
$$;

-- The creator looked in their UPI app and says if the money came. A wrong tap
-- can be changed once, for a day.
create function public.decide_support(p_id bigint, p_arrived boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_support private.clipcash_supports;
  v_status text := case when p_arrived then 'confirmed' else 'declined' end;
  v_title text;
begin
  update private.clipcash_supports
  set status = v_status, decided_at = now(), changed = status <> 'waiting'
  where id = p_id and creator_id = auth.uid() and p_arrived is not null and status <> v_status
    and (status = 'waiting' or (not changed and decided_at > now() - interval '1 day'))
  returning * into v_support;
  if v_support.id is null then
    raise no_data_found using message = 'Nothing to change';
  end if;

  if v_support.fan_id is not null then
    select title into v_title from public.clips where id = v_support.clip_id;
    insert into public.notifications (user_id, from_user_id, type, clip_id, message, read)
    values (
      v_support.fan_id, v_support.creator_id, 'thanks', v_support.clip_id,
      case when p_arrived
        then 'got your ₹' || v_support.amount || ' and says thank you'
        else 'could not find your ₹' || v_support.amount || ' payment. Check it in your UPI app' end
        || coalesce(', for "' || v_title || '"', ''),
      false
    );
  end if;
end
$$;


-- THE FAN

-- For everyone: is support open for this clip, and who gave it. No UPI ID here.
create function public.get_support(p_clip bigint) returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object(
    'open', private.clipcash_open(c.user_id) and c.user_id is distinct from auth.uid(),
    'supporters', (
      select coalesce(json_agg(item order by item.id desc), '[]')
      from (
        select s.id, s.message, s.created_at, case when s.hidden then null else p.username end as username
        from private.clipcash_supports s
        left join public.profiles p on p.user_id = s.fan_id
        where s.clip_id = c.id and s.status = 'confirmed'
        order by s.id desc limit 30
      ) item
    )
  )
  from public.clips c where c.id = p_clip
$$;

create function public.get_support_details(p_clip bigint) returns json
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_creator uuid;
begin
  select user_id into v_creator from public.clips where id = p_clip;
  if auth.uid() is null or v_creator is null or v_creator = auth.uid()
    or not private.clipcash_open(v_creator) then
    raise insufficient_privilege using message = 'Support is not open';
  end if;

  return (
    select json_build_object(
      'upi_id', upi_id, 'payee_name', payee_name,
      'waiting', exists (
        select 1 from private.clipcash_supports
        where fan_id = auth.uid() and clip_id = p_clip and status = 'waiting'
      )
    )
    from private.clipcash_accounts where user_id = v_creator
  );
end
$$;

create function public.claim_support(p_clip bigint, p_amount integer, p_message text, p_hidden boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_fan uuid := auth.uid();
  v_clip public.clips;
begin
  select * into v_clip from public.clips where id = p_clip;
  if v_fan is null or v_clip.user_id is null or v_clip.user_id = v_fan
    or not private.clipcash_open(v_clip.user_id) then
    raise insufficient_privilege using message = 'Support is not open';
  end if;
  if (
    select count(*) from private.clipcash_supports
    where fan_id = v_fan and created_at > now() - interval '1 day'
  ) >= 10 then
    raise check_violation using message = 'Too many today';
  end if;

  insert into private.clipcash_supports (creator_id, fan_id, clip_id, amount, message, hidden)
  values (v_clip.user_id, v_fan, p_clip, p_amount, trim(coalesce(p_message, '')), coalesce(p_hidden, false));

  insert into public.notifications (user_id, from_user_id, type, clip_id, message, read)
  values (
    v_clip.user_id, v_fan, 'support', p_clip,
    'says they sent ₹' || p_amount || ' for your clip "' || coalesce(v_clip.title, 'Untitled')
      || '". Check your UPI app',
    false
  );
end
$$;


-- ADMINS

-- No UPI IDs here: an admin does not need them.
create function public.admin_clipcash() returns json
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  return (
    select coalesce(json_agg(item order by item.declined desc, item.username), '[]')
    from (
      select u.user_id, p.username, coalesce(a.is_on, false) as is_on,
        b.user_id is not null as blocked,
        (select count(*) from private.clipcash_supports where creator_id = u.user_id and status = 'confirmed') as confirmed,
        (select count(*) from private.clipcash_supports where creator_id = u.user_id and status = 'declined') as declined
      from (
        select user_id from private.clipcash_accounts union select user_id from private.clipcash_blocks
      ) u
      left join private.clipcash_accounts a using (user_id)
      left join private.clipcash_blocks b using (user_id)
      left join public.profiles p using (user_id)
      limit 300
    ) item
  );
end
$$;

create function public.admin_block_clipcash(p_user uuid, p_blocked boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_blocked then
    insert into private.clipcash_blocks (user_id) values (p_user) on conflict do nothing;
  else
    delete from private.clipcash_blocks where user_id = p_user;
  end if;

  if found then
    insert into public.notifications (user_id, type, message, read)
    values (
      p_user, 'clipcash',
      case when p_blocked then 'ClipCash was switched off for your account'
        else 'You can use ClipCash again' end,
      false
    );
  end if;
end
$$;


-- ALERTS ON PHONES OPEN THE RIGHT PAGE

create or replace function public.get_push_job(p_secret text, p_id bigint) returns json
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.check_push_secret(p_secret);
  return (
    select json_build_object(
      'message', json_build_object(
        'title', case when n.from_user_id is null then 'FragBeats'
          else coalesce('@' || p.username, 'Someone') end,
        'body', upper(left(n.message, 1)) || substr(n.message, 2),
        'url', case
          when n.type = 'report' then '/admin'
          when n.type in ('support', 'clipcash') then '/clipcash'
          when n.clip_id is not null then '/clip/' || n.clip_id
          when p.username is not null then '/u/' || p.username
          else '/notifications' end,
        -- Many likes on one clip stay one alert.
        'tag', case when n.type = 'like' then 'like-' || n.clip_id
          else 'notification-' || n.id end
      ),
      'devices', (
        select coalesce(json_agg(json_build_object(
          'endpoint', d.endpoint,
          'keys', json_build_object('p256dh', d.p256dh, 'auth', d.auth)
        )), '[]')
        from private.push_devices d where d.user_id = n.user_id
      )
    )
    from public.notifications n
    left join public.profiles p on p.user_id = n.from_user_id
    where n.id = p_id and not coalesce(n.read, false)
  );
end
$$;


-- WHO MAY CALL WHAT

revoke all on private.clipcash_accounts, private.clipcash_blocks, private.clipcash_supports
  from public, anon, authenticated;
revoke all on function private.clipcash_open(uuid) from public, anon, authenticated;
revoke all on function
  public.save_clipcash(text, text, boolean),
  public.set_clipcash(boolean),
  public.delete_clipcash(),
  public.get_my_clipcash(),
  public.decide_support(bigint, boolean),
  public.get_support(bigint),
  public.get_support_details(bigint),
  public.claim_support(bigint, integer, text, boolean),
  public.admin_clipcash(),
  public.admin_block_clipcash(uuid, boolean)
  from public, anon;
grant execute on function public.get_support(bigint) to anon, authenticated;
grant execute on function
  public.save_clipcash(text, text, boolean),
  public.set_clipcash(boolean),
  public.delete_clipcash(),
  public.get_my_clipcash(),
  public.decide_support(bigint, boolean),
  public.get_support_details(bigint),
  public.claim_support(bigint, integer, text, boolean),
  public.admin_clipcash(),
  public.admin_block_clipcash(uuid, boolean)
  to authenticated;
