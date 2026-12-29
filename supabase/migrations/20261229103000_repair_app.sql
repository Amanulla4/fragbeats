-- Step 1: everything here also works with the old version of the app.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;


-- PROFILES

-- Onboarding saves "on conflict (user_id)", which needs this.
alter table public.profiles
  add constraint profiles_user_id_key unique (user_id);

alter table public.profiles
  add column notify_likes boolean not null default true,
  add column notify_comments boolean not null default true,
  add column notify_follows boolean not null default true,
  add column allow_comments boolean not null default true;


-- LIKES AND VIEWS

alter table public.clips
  alter column views set default 0,
  alter column likes set default 0;

-- Only the owner may update a clip, so the likes and views of
-- everybody else were never saved. The database counts them now.
create function private.count_likes() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_clip bigint := coalesce(new.clip_id, old.clip_id);
begin
  update public.clips
  set likes = (
    select count(*) from public.clip_likes where clip_id = v_clip
  )
  where id = v_clip;

  return null;
end
$$;

create trigger count_likes
  after insert or delete on public.clip_likes
  for each row execute function private.count_likes();

create function public.add_view(p_clip bigint) returns void
language sql security definer set search_path = ''
as $$
  update public.clips set views = coalesce(views, 0) + 1
  where id = p_clip
$$;

update public.clips c
set likes = (
  select count(*) from public.clip_likes l where l.clip_id = c.id
);


-- CLIPS WHOSE FILES ARE GONE

-- Their addresses are kept here, in case the files are found again.
create table private.missing_clip_files as
select c.id, c.video_url, c.thumbnail_url, now() as noted_at
from public.clips c
where c.video_url is not null
  and not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'clips' and c.video_url like '%/clips/' || o.name
  );

-- The app hides a clip without a video from everyone but its owner.
update public.clips c
set video_url = null, thumbnail_url = null
from private.missing_clip_files m
where m.id = c.id;


-- DELETING

create policy "Users can delete own clips" on public.clips
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Users can delete own comments" on public.comments
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Users can delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'clips' and owner_id = (select auth.uid())::text);


-- WAITLIST AND CONTACT FORM

-- Read these in the Supabase table editor. The app cannot read them.
create table public.waitlist (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 80),
  email text not null unique check (
    char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  created_at timestamptz not null default now()
);

create table public.contact_messages (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (
    char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  message text not null check (char_length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);

alter table public.waitlist enable row level security;
alter table public.contact_messages enable row level security;
revoke all on public.waitlist, public.contact_messages
  from anon, authenticated;

create function public.join_waitlist(p_name text, p_email text)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.waitlist (name, email)
  values (btrim(p_name), lower(btrim(p_email)))
  on conflict (email) do nothing
$$;

create function public.send_message(
  p_name text, p_email text, p_message text
) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if (
    select count(*) from public.contact_messages
    where email = lower(btrim(p_email))
      and created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception 'Too many messages today' using errcode = 'P0001';
  end if;

  insert into public.contact_messages (name, email, message)
  values (btrim(p_name), lower(btrim(p_email)), btrim(p_message));
end
$$;


-- REAL NUMBERS FOR THE HOME PAGE

create function public.get_site_stats()
returns table (creators bigint, clips bigint, views bigint, waiting bigint)
language sql stable security definer set search_path = ''
as $$
  select
    (select count(*) from public.profiles),
    (select count(*) from public.clips where video_url is not null),
    (select coalesce(sum(c.views), 0)::bigint from public.clips c),
    (select count(*) from public.waitlist)
$$;


-- ACCOUNT

create function public.delete_account() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  delete from public.clips where user_id = v_user;
  delete from auth.users where id = v_user;
end
$$;


-- LIVE UPDATES

alter publication supabase_realtime add table public.notifications;


-- WHO MAY CALL WHAT

revoke all on all functions in schema private
  from public, anon, authenticated;

revoke all on function
  public.add_view(bigint),
  public.join_waitlist(text, text),
  public.send_message(text, text, text),
  public.get_site_stats(),
  public.delete_account()
from public, anon, authenticated;

grant execute on function
  public.add_view(bigint),
  public.join_waitlist(text, text),
  public.send_message(text, text, text),
  public.get_site_stats()
to anon, authenticated;

grant execute on function public.delete_account() to authenticated;
