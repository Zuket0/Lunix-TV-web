begin;

-- Keep the existing progress format. PostgreSQL merges into the current row
-- under a row lock, so two videos do not replace each other's progress.
create function public.lunix_save_progress(
  video_key text, position_seconds double precision, duration_seconds double precision
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null or video_key is null or length(video_key) not between 1 and 8192
     or position_seconds is null or duration_seconds is null
     or not (duration_seconds > 0 and duration_seconds <= 31536000
             and position_seconds >= 0 and position_seconds <= duration_seconds) then
    raise exception 'Invalid playback progress' using errcode = '22023';
  end if;

  update public.user_data
  set progress = case
    when position_seconds < 6 then coalesce(progress, '{}'::jsonb) - video_key
    else coalesce(progress, '{}'::jsonb) || jsonb_build_object(
      video_key, jsonb_build_object(
        'currentTime', position_seconds,
        'duration', duration_seconds,
        'isFinished', duration_seconds - position_seconds <= 120
      )
    )
  end
  where user_id = (select auth.uid());
end;
$$;

revoke all on function public.lunix_save_progress(text, double precision, double precision)
from public, anon, authenticated;
grant execute on function public.lunix_save_progress(text, double precision, double precision)
to authenticated;

alter table public.user_data
  drop constraint user_data_user_id_fkey,
  add constraint user_data_user_id_fkey
    foreign key (user_id) references auth.users (id) on delete cascade;

-- Stop playback access from already-issued tokens after account deletion.
create or replace function public.lunix_resolve_playback(title_id bigint, requested_key text)
returns table (video_url text, subtitle_url text)
language sql stable security definer
set search_path = ''
as $$
  select source.video_url, source.subtitle_url
  from public.catalog as c
  cross join lateral (
    select c."videoUrl" as video_url, c.subtitle_url
    where lower(c.type) in ('movie', 'pelicula')
    union all
    select e.video_url, e.subtitle_url
    from public.episodes as e
    where e.catalog_id = c.id and lower(c.type) not in ('movie', 'pelicula')
    union all
    select episode.value ->> 'videoUrl', episode.value ->> 'subtitle_url'
    from jsonb_array_elements(
      case when jsonb_typeof(c.seasons) = 'array' then c.seasons else '[]'::jsonb end
    ) as season(value)
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(season.value -> 'episodes') = 'array'
           then season.value -> 'episodes' else '[]'::jsonb end
    ) as episode(value)
    where lower(c.type) not in ('movie', 'pelicula')
  ) as source
  where exists (
    select 1 from auth.users as account where account.id = (select auth.uid())
  )
    and c.id = title_id and c.is_active is true
    and public.lunix_playback_key(source.video_url) = requested_key
  limit 1;
$$;

create table public.admin_activity (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id uuid,
  resource text not null,
  resource_id text not null,
  operation text not null check (operation in ('INSERT', 'UPDATE', 'DELETE')),
  label text,
  previous_visibility boolean,
  current_visibility boolean
);

alter table public.admin_activity enable row level security;
revoke all on public.admin_activity from public, anon, authenticated;
grant select on public.admin_activity to authenticated;

create policy "LunixTV admin reads activity"
on public.admin_activity for select to authenticated
using (exists (
  select 1 from public.user_data
  where user_id = (select auth.uid()) and role = 'admin'
));

create schema if not exists lunixtv_private;
revoke all on schema lunixtv_private from public, anon, authenticated;

create function lunixtv_private.record_admin_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  before_row jsonb;
  after_row jsonb;
  entry jsonb;
begin
  if tg_op <> 'INSERT' then before_row := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then after_row := to_jsonb(new); end if;
  if tg_op = 'UPDATE' and before_row = after_row then return null; end if;
  entry := coalesce(after_row, before_row);

  insert into public.admin_activity (
    actor_id, resource, resource_id, operation, label,
    previous_visibility, current_visibility
  ) values (
    auth.uid(), tg_table_name, entry ->> 'id', tg_op,
    coalesce(entry ->> 'title', entry ->> 'name'),
    (before_row ->> 'is_active')::boolean,
    (after_row ->> 'is_active')::boolean
  );
  return null;
end;
$$;

revoke all on function lunixtv_private.record_admin_activity() from public, anon, authenticated;

create trigger lunix_catalog_activity
after insert or update or delete on public.catalog
for each row execute function lunixtv_private.record_admin_activity();

create trigger lunix_episode_activity
after insert or update or delete on public.episodes
for each row execute function lunixtv_private.record_admin_activity();

create trigger lunix_character_activity
after insert or update or delete on public.characters
for each row execute function lunixtv_private.record_admin_activity();

commit;
