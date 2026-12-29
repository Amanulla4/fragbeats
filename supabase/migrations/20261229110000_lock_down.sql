-- Step 2: run after the new version of the app is live.


-- NOTIFICATIONS

-- Anyone could send any text to any player. The database writes them now,
-- once per like and follow, and only when the player wants them.
create function private.notify(
  p_to uuid, p_from uuid, p_type text, p_clip bigint, p_message text
) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_to is null or p_from is null or p_to = p_from then
    return;
  end if;

  if exists (
    select 1 from public.profiles
    where user_id = p_to and not case p_type
      when 'like' then notify_likes
      when 'comment' then notify_comments
      else notify_follows
    end
  ) then
    return;
  end if;

  if p_type <> 'comment' and exists (
    select 1 from public.notifications
    where user_id = p_to and from_user_id = p_from and type = p_type
      and clip_id is not distinct from p_clip
  ) then
    return;
  end if;

  insert into public.notifications (
    user_id, from_user_id, type, clip_id, message, read
  )
  values (p_to, p_from, p_type, p_clip, p_message, false);
end
$$;

create function private.notify_about_clip() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_clip public.clips;
begin
  select * into v_clip from public.clips where id = new.clip_id;

  if tg_table_name = 'clip_likes' then
    perform private.notify(
      v_clip.user_id, new.user_id, 'like', v_clip.id,
      'liked your clip "' || coalesce(v_clip.title, 'Untitled') || '"'
    );
  else
    perform private.notify(
      v_clip.user_id, new.user_id, 'comment', v_clip.id,
      'commented on your clip "' || coalesce(v_clip.title, 'Untitled') || '"'
    );
  end if;

  return null;
end
$$;

create function private.notify_about_follow() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.notify(
    new.following_id, new.follower_id, 'follow', null,
    'started following you'
  );

  return null;
end
$$;

create trigger notify_like after insert on public.clip_likes
  for each row execute function private.notify_about_clip();
create trigger notify_comment after insert on public.comments
  for each row execute function private.notify_about_clip();
create trigger notify_follow after insert on public.follows
  for each row execute function private.notify_about_follow();

revoke all on all functions in schema private
  from public, anon, authenticated;

drop policy "Users can insert notifications" on public.notifications;


-- WHO MAY READ AND CHANGE WHICH COLUMNS

revoke all on
  public.bookmarks, public.clip_likes, public.clips, public.comments,
  public.follows, public.notifications, public.profiles, public.reports
from anon, authenticated;

grant select on public.clips, public.clip_likes, public.comments,
  public.follows to anon, authenticated;

-- Everything except the email address.
grant select (
  user_id, username, created_at, avatar_url, bio, verified,
  notify_likes, notify_comments, notify_follows, allow_comments
) on public.profiles to anon, authenticated;

-- Nobody can give themselves the verified badge.
grant insert (user_id, username, avatar_url, bio)
  on public.profiles to authenticated;
grant update (
  user_id, username, avatar_url, bio,
  notify_likes, notify_comments, notify_follows, allow_comments
) on public.profiles to authenticated;

-- Likes and views are counted by the database.
grant insert (
  title, game, music, emoji, color, video_url, thumbnail_url, user_id
) on public.clips to authenticated;
grant update (title, game, music) on public.clips to authenticated;
grant delete on public.clips to authenticated;

grant insert (user_id, clip_id), delete
  on public.clip_likes to authenticated;
grant insert (follower_id, following_id), delete
  on public.follows to authenticated;
grant insert (user_id, clip_id, text), delete
  on public.comments to authenticated;
grant select, insert (user_id, clip_id), delete
  on public.bookmarks to authenticated;
grant select, update (read) on public.notifications to authenticated;
grant select, insert (user_id, clip_id, reason)
  on public.reports to authenticated;


-- CONTENT RULES

alter table public.comments add constraint comments_length
  check (char_length(btrim(text)) between 1 and 500) not valid;
alter table public.clips add constraint clips_title_length
  check (char_length(title) <= 80) not valid;
alter table public.profiles add constraint profiles_bio_length
  check (char_length(bio) <= 160) not valid;
alter table public.follows add constraint follows_not_self
  check (follower_id <> following_id) not valid;

-- Videos must come from this app's own storage.
drop policy "Users can insert own clips" on public.clips;
create policy "Users can insert own clips" on public.clips
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and video_url like
      'https://bnwwlupqydjjwcwaapmh.supabase.co/storage/v1/object/public/clips/%'
  );

-- A creator can close the comments on their clips.
drop policy "Users can insert own comments" on public.comments;
create policy "Users can insert own comments" on public.comments
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and not exists (
      select 1 from public.clips c
      join public.profiles p on p.user_id = c.user_id
      where c.id = clip_id and not p.allow_comments
        and c.user_id <> (select auth.uid())
    )
  );


-- UPLOADS: own file names, videos and pictures only, 50 MB at most

drop policy "Authenticated users can upload clips" on storage.objects;
create policy "Users can upload own files" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'clips'
    and starts_with(name, (select auth.uid())::text || '_')
  );

update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array[
      'video/*', 'image/jpeg', 'image/png', 'image/webp'
    ]
where id = 'clips';
