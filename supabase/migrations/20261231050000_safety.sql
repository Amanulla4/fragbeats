-- BLOCKING, REPORTING AND SUSPENDING PLAYERS, AGREEING TO THE TERMS

create table private.blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id),
  check (user_id <> blocked_id)
);
create index on private.blocks (blocked_id);

create table private.suspensions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table private.terms_agreed (
  user_id uuid primary key references auth.users (id) on delete cascade,
  agreed_at timestamptz not null default now()
);

-- A copy of the comment stays, so that deleting it does not hide the evidence.
create table private.user_reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  comment_id bigint references public.comments (id) on delete set null,
  comment_text text,
  reason text not null check (char_length(reason) between 3 and 200),
  created_at timestamptz not null default now()
);
create index on private.user_reports (user_id);
create index on private.user_reports (reporter_id, created_at);
create index on private.user_reports (comment_id);


-- WHO THE CALLER DOES NOT SEE

create function private.is_suspended() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.suspensions where user_id = auth.uid())
$$;

-- Suspended players are hidden from everyone but themselves. A block hides two
-- players from each other. Admins still see everyone they did not block.
create function private.hidden_users() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select blocked_id from private.blocks where user_id = auth.uid()
  union
  select user_id from private.blocks where blocked_id = auth.uid() and not public.is_admin()
  union
  select user_id from private.suspensions
  where user_id is distinct from auth.uid() and not public.is_admin()
$$;

create policy "Hide blocked and suspended creators" on public.clips
  as restrictive for select
  using (user_id is null or user_id not in (select private.hidden_users()));

create policy "Hide blocked and suspended players" on public.comments
  as restrictive for select
  using (user_id is null or user_id not in (select private.hidden_users()));


-- WHAT A BLOCKED OR SUSPENDED PLAYER CANNOT DO

create policy "Not while suspended" on public.clips
  as restrictive for insert to authenticated
  with check (not (select private.is_suspended()));

create policy "Not while suspended" on public.profiles
  as restrictive for update to authenticated
  using (not (select private.is_suspended()));

-- The clip and the comment have to be ones the caller can see.
create function private.may_comment(p_clip bigint, p_parent bigint) returns boolean
language sql stable security definer set search_path = ''
as $$
  select not private.is_suspended()
    and not exists (
      select 1 from public.clips
      where id = p_clip and user_id in (select private.hidden_users())
    )
    and not exists (
      select 1 from public.comments
      where id = p_parent and user_id in (select private.hidden_users())
    )
$$;

create policy "Not to someone who blocked me" on public.comments
  as restrictive for insert to authenticated
  with check (private.may_comment(clip_id, parent_id));

create policy "Not to someone who blocked me" on public.clip_likes
  as restrictive for insert to authenticated
  with check (private.may_comment(clip_id, null));

create policy "Not to someone who blocked me" on public.follows
  as restrictive for insert to authenticated
  with check (
    not (select private.is_suspended())
    and following_id not in (select private.hidden_users())
  );

-- No UPI ID and no payments between two players who blocked each other.
create or replace function private.clipcash_open(p_creator uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.clipcash_accounts where user_id = p_creator and is_on)
    and not exists (select 1 from private.clipcash_blocks where user_id = p_creator)
    and p_creator not in (select private.hidden_users())
$$;

create or replace function public.get_support(p_clip bigint) returns json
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
          and (s.fan_id is null or s.fan_id not in (select private.hidden_users()))
        order by s.id desc limit 30
      ) item
    )
  )
  from public.clips c where c.id = p_clip
$$;

create or replace function public.get_challenge_entries(p_challenge bigint) returns json
language sql stable security definer set search_path = ''
as $$
  select coalesce(json_agg(item order by item.votes desc, item.created_at, item.id), '[]')
  from (
    select c.id, c.title, c.game, c.video_url, c.thumbnail_url, c.duration,
      c.views, c.created_at, c.user_id, p.username, p.verified, v.votes,
      v.votes as likes
    from private.challenge_votes(p_challenge) v
    join public.clips c on c.id = v.clip_id
    join public.challenges h on h.id = c.challenge_id
      and h.starts_on <= public.challenge_week()
    left join public.profiles p on p.user_id = c.user_id
    where c.user_id is null or c.user_id not in (select private.hidden_users())
    order by v.votes desc, c.created_at, c.id
    limit 100
  ) item
$$;


-- WHAT A PLAYER CAN DO

create function private.require_user() returns uuid
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Log in first';
  end if;
  return auth.uid();
end
$$;

create function public.get_my_standing() returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object(
    'agreed', exists (select 1 from private.terms_agreed where user_id = private.require_user()),
    'suspended', private.is_suspended()
  )
$$;

create function public.agree_to_terms() returns void
language sql security definer set search_path = ''
as $$
  insert into private.terms_agreed (user_id) values (private.require_user())
  on conflict do nothing
$$;

create function public.get_my_blocks() returns json
language sql stable security definer set search_path = ''
as $$
  select coalesce(json_agg(json_build_object(
    'user_id', b.blocked_id, 'username', p.username, 'avatar_url', p.avatar_url
  ) order by b.created_at desc), '[]')
  from private.blocks b
  left join public.profiles p on p.user_id = b.blocked_id
  where b.user_id = private.require_user()
$$;

create function public.block_user(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := private.require_user();
begin
  if not p_on then
    delete from private.blocks where user_id = v_me and blocked_id = p_user;
    return;
  end if;

  if p_user = v_me then
    raise check_violation using message = 'You cannot block yourself';
  end if;

  insert into private.blocks (user_id, blocked_id) values (v_me, p_user)
  on conflict do nothing;
  delete from public.follows
  where (follower_id, following_id) in ((v_me, p_user), (p_user, v_me));
  delete from public.notifications where user_id = v_me and from_user_id = p_user and type <> 'report';
end
$$;

-- A player, or one comment of a player. Admins hear about it once, until they
-- have read it.
create function public.report_user(p_user uuid, p_reason text, p_comment bigint default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := private.require_user();
  v_text text;
begin
  if p_user = v_me then
    raise check_violation using message = 'You cannot report yourself';
  end if;

  if p_comment is not null then
    select text into v_text from public.comments where id = p_comment and user_id = p_user;
    if v_text is null then
      raise no_data_found using message = 'The comment is gone';
    end if;
  end if;

  -- Saying it twice does not count twice.
  if exists (
    select 1 from private.user_reports
    where reporter_id = v_me and user_id = p_user and comment_id is not distinct from p_comment
  ) then
    return;
  end if;

  if (
    select count(*) from private.user_reports
    where reporter_id = v_me and created_at > now() - interval '1 day'
  ) >= 20 then
    raise check_violation using message = 'Too many today';
  end if;

  insert into private.user_reports (reporter_id, user_id, comment_id, comment_text, reason)
  values (v_me, p_user, p_comment, v_text, trim(p_reason));

  insert into public.notifications (user_id, from_user_id, type, message, read)
  select a.user_id, p_user, 'report', 'was reported: ' || left(trim(p_reason), 100), false
  from private.admins a
  where a.user_id <> p_user and not exists (
    select 1 from public.notifications n
    where n.user_id = a.user_id and n.type = 'report' and n.from_user_id = p_user and not n.read
  );
end
$$;


-- WHAT AN ADMIN CAN DO

-- Reported players first, then the suspended ones.
create function public.admin_people() returns json
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_admin();

  return (
    select coalesce(json_agg(item order by item.latest desc nulls last), '[]')
    from (
      select u.user_id, p.username,
        exists (select 1 from private.suspensions s where s.user_id = u.user_id) as suspended,
        max(r.created_at) as latest,
        coalesce(json_agg(json_build_object(
          'id', r.id, 'reason', r.reason, 'comment_id', r.comment_id,
          'comment', r.comment_text, 'created_at', r.created_at
        ) order by r.created_at desc) filter (where r.id is not null), '[]') as reports
      from (
        select user_id from private.user_reports
        union select user_id from private.suspensions
      ) u
      left join private.user_reports r on r.user_id = u.user_id
      left join public.profiles p on p.user_id = u.user_id
      group by u.user_id, p.username
      order by max(r.created_at) desc nulls last
      limit 200
    ) item
  );
end
$$;

create function public.admin_clear_person(p_user uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from private.user_reports where user_id = p_user;
end
$$;

create function public.admin_delete_comment(p_id bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.comments where id = p_id;
end
$$;

create function public.admin_suspend(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  if not p_on then
    delete from private.suspensions where user_id = p_user;
    return;
  end if;

  if exists (select 1 from private.admins where user_id = p_user) then
    raise check_violation using message = 'Admins cannot be suspended';
  end if;
  insert into private.suspensions (user_id) values (p_user) on conflict do nothing;
end
$$;


-- WHO MAY CALL WHAT

revoke all on private.blocks, private.suspensions, private.terms_agreed, private.user_reports
  from public, anon, authenticated;

revoke all on function
  private.is_suspended(),
  private.hidden_users(),
  private.may_comment(bigint, bigint),
  private.require_user()
  from public, anon, authenticated;
-- The policies above run as the caller. The private schema is not reachable
-- through the API.
grant execute on function private.hidden_users() to anon, authenticated;
grant execute on function private.is_suspended(), private.may_comment(bigint, bigint) to authenticated;

revoke all on function
  public.get_my_standing(),
  public.agree_to_terms(),
  public.get_my_blocks(),
  public.block_user(uuid, boolean),
  public.report_user(uuid, text, bigint),
  public.admin_people(),
  public.admin_clear_person(uuid),
  public.admin_delete_comment(bigint),
  public.admin_suspend(uuid, boolean)
  from public, anon;
grant execute on function
  public.get_my_standing(),
  public.agree_to_terms(),
  public.get_my_blocks(),
  public.block_user(uuid, boolean),
  public.report_user(uuid, text, bigint),
  public.admin_people(),
  public.admin_clear_person(uuid),
  public.admin_delete_comment(bigint),
  public.admin_suspend(uuid, boolean)
  to authenticated;
