begin;

-- Preserve the URL normalization used by existing progress records.
create function public.lunix_playback_key(video_url text)
returns text
language sql immutable strict
set search_path = ''
as $$
  select case when video_url <> '' then pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(
      case when strpos(video_url, 'dropbox.com') > 0 then
        regexp_replace(regexp_replace(regexp_replace(
          video_url, 'www[.]dropbox[.]com', 'dl.dropboxusercontent.com'),
          'dropbox[.]com', 'dl.dropboxusercontent.com'), 'dl=0', 'raw=1')
      else video_url end, 'UTF8'
    )), 'hex'
  ) end;
$$;

revoke all on function public.lunix_playback_key(text) from public, anon, authenticated;
grant execute on function public.lunix_playback_key(text) to anon, authenticated;

-- Owner-executed views intentionally expose only active, allowlisted metadata.
create or replace view public.public_catalog_metadata with (security_barrier = true) as
select c.id, c.created_at, c.type, c.title, c.rating, c.year, c.image, c.logo,
       c.author, c.genres, c.description, c."trailerUrl", c.origin, c.audio,
       c.is_active,
       (
         select jsonb_agg(
           jsonb_build_object(
             'name', season.value ->> 'name',
             'episodes', coalesce((
               select jsonb_agg(
                 jsonb_build_object(
                   'title', episode.value ->> 'title',
                   'imageUrl', episode.value ->> 'imageUrl',
                   'audio', episode.value ->> 'audio',
                   'duration', episode.value ->> 'duration',
                   'playback_key', public.lunix_playback_key(episode.value ->> 'videoUrl')
                 ) order by episode.position
               )
               from jsonb_array_elements(
                 case when jsonb_typeof(season.value -> 'episodes') = 'array'
                      then season.value -> 'episodes' else '[]'::jsonb end
               ) with ordinality as episode(value, position)
             ), '[]'::jsonb)
           ) order by season.position
         )
         from jsonb_array_elements(
           case when jsonb_typeof(c.seasons) = 'array'
                then c.seasons else '[]'::jsonb end
         ) with ordinality as season(value, position)
       ) as seasons,
       public.lunix_playback_key(c."videoUrl") as playback_key
from public.catalog as c
where c.is_active is true;

create or replace view public.public_episode_metadata with (security_barrier = true) as
select e.id, e.catalog_id, e.season_number, e.episode_number, e.title,
       e.image_url, e.audio, e.created_at, e.season_name,
       public.lunix_playback_key(e.video_url) as playback_key
from public.episodes as e
join public.catalog as c on c.id = e.catalog_id
where c.is_active is true;

create function public.lunix_resolve_playback(title_id bigint, requested_key text)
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
  where (select auth.uid()) is not null
    and c.id = title_id and c.is_active is true
    and public.lunix_playback_key(source.video_url) = requested_key
  limit 1;
$$;

revoke all on function public.lunix_resolve_playback(bigint, text)
from public, anon, authenticated;
grant execute on function public.lunix_resolve_playback(bigint, text)
to authenticated;

commit;
