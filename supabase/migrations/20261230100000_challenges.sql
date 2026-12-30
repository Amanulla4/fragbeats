-- WEEKLY CHALLENGE

-- The Monday that started this week, in India.
create function public.challenge_week() returns date
language sql stable set search_path = ''
as $$
  select date_trunc('week', now() at time zone 'Asia/Kolkata')::date
$$;

create table public.challenges (
  id bigint generated always as identity primary key,
  starts_on date not null unique check (extract(isodow from starts_on) = 1),
  title text not null check (char_length(title) between 3 and 60),
  description text not null default '' check (char_length(description) <= 200),
  closed_at timestamptz,
  winner_clip_id bigint references public.clips (id) on delete set null,
  winner_user_id uuid references auth.users (id) on delete set null
);

create index challenges_winner_clip_idx on public.challenges (winner_clip_id);
create index challenges_winner_user_idx on public.challenges (winner_user_id);

alter table public.challenges enable row level security;

-- Planned challenges stay a surprise.
create policy "Everyone can read started challenges" on public.challenges
  for select using (starts_on <= public.challenge_week());

alter table public.clips add column challenge_id bigint
  references public.challenges (id) on delete set null;
create index clips_challenge_idx on public.clips (challenge_id);
-- One entry each.
create unique index clips_one_entry_idx on public.clips (user_id, challenge_id)
  where challenge_id is not null;

drop policy "Users can insert own clips" on public.clips;
create policy "Users can insert own clips" on public.clips
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and video_url like
      'https://bnwwlupqydjjwcwaapmh.supabase.co/storage/v1/object/public/clips/%'
    and (challenge_id is null or exists (
      select 1 from public.challenges c
      where c.id = challenge_id and c.starts_on = public.challenge_week()
    ))
  );


-- THE WINNER

-- Likes that count: from other players, before the week ended.
create function private.challenge_votes(p_challenge bigint)
returns table (clip_id bigint, votes bigint)
language sql stable security definer set search_path = ''
as $$
  select c.id, count(l.id)
  from public.clips c
  join public.challenges h on h.id = c.challenge_id
  left join public.clip_likes l on l.clip_id = c.id
    and l.user_id <> c.user_id
    and l.created_at < (h.starts_on + 7)::timestamp at time zone 'Asia/Kolkata'
  where c.challenge_id = p_challenge
  group by c.id
$$;

-- Runs when someone opens the app after the week. The result is the same
-- whoever comes first, and whenever.
create function private.close_challenges() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_challenge public.challenges;
  v_clip public.clips;
begin
  for v_challenge in
    select * from public.challenges
    where closed_at is null and starts_on < public.challenge_week()
    order by starts_on
    for update skip locked
  loop
    select c.* into v_clip
    from private.challenge_votes(v_challenge.id) v
    join public.clips c on c.id = v.clip_id
    where v.votes > 0
    order by v.votes desc, c.created_at, c.id
    limit 1;

    update public.challenges
    set closed_at = now(), winner_clip_id = v_clip.id, winner_user_id = v_clip.user_id
    where id = v_challenge.id;

    if v_clip.id is not null then
      insert into public.notifications (user_id, type, clip_id, message, read)
      values (
        v_clip.user_id, 'winner', v_clip.id,
        'You won the weekly challenge "' || v_challenge.title || '" with your clip "'
          || coalesce(v_clip.title, 'Untitled') || '"',
        false
      );
    end if;
  end loop;
end
$$;


-- WHAT THE APP SHOWS

create function public.get_challenge() returns json
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.close_challenges();

  return json_build_object(
    'current', (
      select json_build_object(
        'id', c.id,
        'title', c.title,
        'description', c.description,
        'ends_at', (c.starts_on + 7)::timestamp at time zone 'Asia/Kolkata',
        'entries', (select count(*) from public.clips where challenge_id = c.id),
        'my_clip_id', (
          select id from public.clips
          where challenge_id = c.id and user_id = (select auth.uid())
        )
      )
      from public.challenges c where c.starts_on = public.challenge_week()
    ),
    'past', (
      select coalesce(json_agg(item order by item.starts_on desc), '[]')
      from (
        select c.id, c.title, c.starts_on, c.winner_clip_id, p.username
        from public.challenges c
        left join public.profiles p on p.user_id = c.winner_user_id
        where c.starts_on < public.challenge_week()
        order by c.starts_on desc limit 12
      ) item
    )
  );
end
$$;

-- The entries of one challenge, best first.
create function public.get_challenge_entries(p_challenge bigint) returns json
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
    order by v.votes desc, c.created_at, c.id
    limit 100
  ) item
$$;


-- WHAT AN ADMIN CAN DO

-- This week's challenge and the planned ones.
create function public.admin_challenges() returns json
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  return json_build_object(
    'week', public.challenge_week(),
    'planned', (
      select coalesce(json_agg(item), '[]')
      from (
        select c.starts_on, c.title, c.description,
          (select count(*) from public.clips where challenge_id = c.id) as entries
        from public.challenges c where c.starts_on >= public.challenge_week()
      ) item
    )
  );
end
$$;

create function public.admin_save_challenge(p_week date, p_title text, p_description text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_week < public.challenge_week() then
    raise check_violation using message = 'That week is over';
  end if;

  insert into public.challenges (starts_on, title, description)
  values (p_week, trim(p_title), trim(coalesce(p_description, '')))
  on conflict (starts_on) do update
    set title = excluded.title, description = excluded.description;
end
$$;

-- Only while nobody has joined it.
create function public.admin_delete_challenge(p_week date) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_week < public.challenge_week() or exists (
    select 1 from public.clips c
    join public.challenges h on h.id = c.challenge_id
    where h.starts_on = p_week
  ) then
    raise check_violation using message = 'This challenge has entries';
  end if;
  delete from public.challenges where starts_on = p_week;
end
$$;

-- A winner that is taken out loses the title, and the next one gets it.
create function private.withdraw_winner(p_clip bigint) returns void
language sql security definer set search_path = ''
as $$
  update public.challenges
  set closed_at = null, winner_clip_id = null, winner_user_id = null
  where winner_clip_id = p_clip;

  delete from public.notifications where type = 'winner' and clip_id = p_clip;
$$;

-- The clip stays online, but not in the challenge.
create function public.admin_take_out(p_clip bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_clip public.clips;
begin
  perform private.require_admin();

  select * into v_clip from public.clips where id = p_clip and challenge_id is not null;
  if v_clip.id is null then
    return;
  end if;

  perform private.withdraw_winner(p_clip);
  update public.clips set challenge_id = null where id = p_clip;
  perform private.close_challenges();

  insert into public.notifications (user_id, type, clip_id, message, read)
  values (
    v_clip.user_id, 'challenge', p_clip,
    'Your clip "' || coalesce(v_clip.title, 'Untitled') || '" was taken out of the weekly challenge',
    false
  );
end
$$;

-- As before, and a removed winner loses the title.
create or replace function public.admin_remove_clip(p_clip bigint, p_reason text)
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

  perform private.withdraw_winner(p_clip);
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


-- WHO MAY CALL WHAT

revoke all on public.challenges from public, anon, authenticated;
grant select on public.challenges to anon, authenticated;
grant insert (challenge_id) on public.clips to authenticated;

revoke all on function
  private.challenge_votes(bigint),
  private.close_challenges(),
  private.withdraw_winner(bigint)
  from public, anon, authenticated;
revoke all on function
  public.challenge_week(),
  public.get_challenge(),
  public.get_challenge_entries(bigint),
  public.admin_challenges(),
  public.admin_save_challenge(date, text, text),
  public.admin_delete_challenge(date),
  public.admin_take_out(bigint)
  from public, anon;
grant execute on function
  public.challenge_week(),
  public.get_challenge(),
  public.get_challenge_entries(bigint)
  to anon, authenticated;
grant execute on function
  public.admin_challenges(),
  public.admin_save_challenge(date, text, text),
  public.admin_delete_challenge(date),
  public.admin_take_out(bigint)
  to authenticated;
