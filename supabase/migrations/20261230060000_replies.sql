-- REPLIES

-- A reply belongs to a comment on the same clip and goes when that goes.
alter table public.comments
  add column parent_id bigint,
  add constraint comments_id_clip_key unique (id, clip_id),
  add constraint comments_parent_fkey foreign key (parent_id, clip_id)
    references public.comments (id, clip_id) on delete cascade;

create index comments_clip_idx on public.comments (clip_id);
create index comments_parent_idx on public.comments (parent_id, clip_id);

grant insert (parent_id) on public.comments to authenticated;


-- CLIP LENGTH, in seconds, shown on the cover

alter table public.clips add column duration integer
  check (duration between 0 and 36000);

grant insert (duration) on public.clips to authenticated;


-- NOTIFICATIONS

create or replace function private.notify_about_clip() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_clip public.clips;
  v_title text;
  v_parent uuid;
begin
  select * into v_clip from public.clips where id = new.clip_id;
  v_title := '"' || coalesce(v_clip.title, 'Untitled') || '"';

  if tg_table_name = 'clip_likes' then
    perform private.notify(
      v_clip.user_id, new.user_id, 'like', v_clip.id,
      'liked your clip ' || v_title
    );
    return null;
  end if;

  if new.parent_id is not null then
    select user_id into v_parent from public.comments where id = new.parent_id;
    perform private.notify(
      v_parent, new.user_id, 'comment', v_clip.id,
      'replied to your comment on ' || v_title
    );
  end if;

  -- The owner of the clip hears once, also when the reply is to them.
  if v_clip.user_id is distinct from v_parent then
    perform private.notify(
      v_clip.user_id, new.user_id, 'comment', v_clip.id,
      'commented on your clip ' || v_title
    );
  end if;

  return null;
end
$$;

revoke all on function private.notify_about_clip()
  from public, anon, authenticated;
