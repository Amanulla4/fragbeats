-- ADMINS

-- Who may use /admin. Only the SQL editor can change this list.
create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.admins where user_id = (select auth.uid()))
$$;

create function private.require_admin() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise insufficient_privilege using message = 'Admins only';
  end if;
end
$$;


-- WHAT THE ADMIN PAGE SHOWS

create function public.admin_overview() returns json
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_admin();

  return json_build_object(
    'reports', (
      select coalesce(json_agg(item order by item.total desc, item.latest desc), '[]')
      from (
        select c.id, c.title, c.game, c.video_url, c.thumbnail_url, p.username,
          count(*) as total,
          max(r.created_at) as latest,
          json_agg(r.reason order by r.created_at) as reasons
        from public.reports r
        join public.clips c on c.id = r.clip_id
        left join public.profiles p on p.user_id = c.user_id
        group by c.id, p.username
        limit 200
      ) item
    ),
    'messages', (
      select coalesce(json_agg(item order by item.created_at desc), '[]')
      from (
        select id, name, email, message, created_at
        from public.contact_messages order by created_at desc limit 200
      ) item
    ),
    'waitlist', (
      select coalesce(json_agg(item order by item.created_at desc), '[]')
      from (
        select name, email, created_at
        from public.waitlist order by created_at desc limit 1000
      ) item
    )
  );
end
$$;


-- WHAT AN ADMIN CAN DO

-- Removes a clip, tells its creator why, and returns the addresses of its
-- files for the app to delete: only the creator's own files, and only when no
-- other clip uses them.
create function public.admin_remove_clip(p_clip bigint, p_reason text)
returns text[]
language plpgsql security definer set search_path = ''
as $$
declare
  v_clip public.clips;
begin
  perform private.require_admin();

  if char_length(trim(coalesce(p_reason, ''))) not between 3 and 200 then
    raise check_violation using message = 'Write a reason';
  end if;

  delete from public.clips where id = p_clip returning * into v_clip;
  if v_clip.id is null then
    return '{}';
  end if;

  -- No clip_id here: the notification has to outlive the clip.
  if v_clip.user_id is not null then
    insert into public.notifications (user_id, type, message, read)
    values (
      v_clip.user_id, 'removed',
      'Your clip "' || coalesce(v_clip.title, 'Untitled') || '" was removed. Reason: ' || trim(p_reason),
      false
    );
  end if;

  return array(
    select url from unnest(array[v_clip.video_url, v_clip.thumbnail_url]) url
    where url like '%/object/public/clips/' || v_clip.user_id || '\_%' and not exists (
      select 1 from public.clips where url in (video_url, thumbnail_url)
    )
  );
end
$$;

create function public.admin_keep_clip(p_clip bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.reports where clip_id = p_clip;
end
$$;

create function public.admin_delete_message(p_id bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.contact_messages where id = p_id;
end
$$;

create policy "Admins can delete files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'clips' and (select public.is_admin()));


-- ADMINS HEAR ABOUT A REPORTED CLIP

-- Once per clip, until they have read it.
create function private.notify_about_report() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, clip_id, message, read)
  select a.user_id, 'report', c.id,
    'The clip "' || coalesce(c.title, 'Untitled') || '" was reported: ' || left(new.reason, 100),
    false
  from private.admins a
  join public.clips c on c.id = new.clip_id
  where not exists (
    select 1 from public.notifications n
    where n.user_id = a.user_id and n.type = 'report' and n.clip_id = c.id and not n.read
  );
  return null;
end
$$;

create trigger notify_about_report after insert on public.reports
  for each row execute function private.notify_about_report();


-- WHO MAY CALL WHAT

revoke all on private.admins from public, anon, authenticated;
revoke all on function private.require_admin(), private.notify_about_report()
  from public, anon, authenticated;
revoke all on function
  public.is_admin(),
  public.admin_overview(),
  public.admin_remove_clip(bigint, text),
  public.admin_keep_clip(bigint),
  public.admin_delete_message(bigint)
  from public, anon;
grant execute on function
  public.is_admin(),
  public.admin_overview(),
  public.admin_remove_clip(bigint, text),
  public.admin_keep_clip(bigint),
  public.admin_delete_message(bigint)
  to authenticated;
