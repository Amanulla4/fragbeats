-- The same like or follow by the same player is told once a day. Before, it
-- was told once and never again, also when they came back months later.
create or replace function private.notify(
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
      and created_at > now() - interval '1 day'
  ) then
    return;
  end if;

  insert into public.notifications (
    user_id, from_user_id, type, clip_id, message, read
  )
  values (p_to, p_from, p_type, p_clip, p_message, false);
end
$$;
