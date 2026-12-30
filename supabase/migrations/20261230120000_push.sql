-- NOTIFICATIONS ON PHONES, ALSO WHEN THE APP IS CLOSED

create extension if not exists pg_net;

-- The server sends to these addresses, so only real push services are
-- accepted.
create table private.push_devices (
  endpoint text primary key check (
    char_length(endpoint) <= 1000
    and endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)+push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)/'
  ),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  updated_at timestamptz not null default now()
);
create index push_devices_user_idx on private.push_devices (user_id);

-- One row: the secret that the database shows to the send-push function, and
-- the push keys, which that function makes for itself the first time.
create table private.push_settings (
  id boolean primary key default true check (id),
  secret text not null,
  public_key text,
  private_key text
);
insert into private.push_settings (secret)
values (gen_random_uuid()::text || gen_random_uuid()::text);


-- THIS DEVICE

create function public.get_push_key() returns text
language sql stable security definer set search_path = ''
as $$ select public_key from private.push_settings $$;

create function public.save_push_device(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise insufficient_privilege using message = 'Sign in first';
  end if;

  -- A phone belongs to whoever is logged in on it.
  insert into private.push_devices (endpoint, user_id, p256dh, auth)
  values (p_endpoint, v_user, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh,
        auth = excluded.auth, updated_at = now();

  -- Ten devices each; the oldest goes first.
  delete from private.push_devices
  where endpoint in (
    select endpoint from private.push_devices
    where user_id = v_user order by updated_at desc, endpoint offset 10
  );
end
$$;

create function public.remove_push_device(p_endpoint text) returns void
language sql security definer set search_path = ''
as $$
  delete from private.push_devices
  where endpoint = p_endpoint and user_id = auth.uid()
$$;


-- SENDING

-- Hands each new notification to the send-push function. A problem here must
-- never stop the like or comment itself.
create function private.push_notification() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from private.push_devices where user_id = new.user_id) then
    perform net.http_post(
      url := 'https://bnwwlupqydjjwcwaapmh.supabase.co/functions/v1/send-push',
      body := jsonb_build_object('id', new.id),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-push-secret', (select secret from private.push_settings)
      )
    );
  end if;
  return null;
exception when others then
  raise warning 'Push not sent: %', sqlerrm;
  return null;
end
$$;

create trigger push_notification after insert on public.notifications
  for each row execute function private.push_notification();

-- For the send-push function only.
create function private.check_push_secret(p_secret text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_secret is null or not exists (
    select 1 from private.push_settings where secret = p_secret
  ) then
    raise insufficient_privilege using message = 'Not allowed';
  end if;
end
$$;

-- Keeps the offered keys only when there are none yet.
create function public.load_push_keys(p_secret text, p_public text, p_private text)
returns json
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.check_push_secret(p_secret);
  update private.push_settings
  set public_key = p_public, private_key = p_private
  where public_key is null;
  return (
    select json_build_object('public', public_key, 'private', private_key)
    from private.push_settings
  );
end
$$;

-- What to show for one notification, and on which devices.
create function public.get_push_job(p_secret text, p_id bigint) returns json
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

create function public.forget_push_devices(p_secret text, p_endpoints text[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.check_push_secret(p_secret);
  delete from private.push_devices where endpoint = any (p_endpoints);
end
$$;


-- WHO MAY CALL WHAT

revoke all on private.push_devices, private.push_settings
  from public, anon, authenticated;
revoke all on function private.push_notification(), private.check_push_secret(text)
  from public, anon, authenticated;
revoke all on function
  public.get_push_key(),
  public.save_push_device(text, text, text),
  public.remove_push_device(text),
  public.load_push_keys(text, text, text),
  public.get_push_job(text, bigint),
  public.forget_push_devices(text, text[])
  from public, anon, authenticated;
grant execute on function
  public.get_push_key(),
  public.save_push_device(text, text, text),
  public.remove_push_device(text)
  to authenticated;
grant execute on function
  public.load_push_keys(text, text, text),
  public.get_push_job(text, bigint),
  public.forget_push_devices(text, text[])
  to service_role;
