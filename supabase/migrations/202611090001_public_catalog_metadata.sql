begin;

-- Owner-executed views intentionally expose only active, allowlisted metadata.
create view public.public_catalog_metadata with (security_barrier = true) as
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
                   'duration', episode.value ->> 'duration'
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
       ) as seasons
from public.catalog as c
where c.is_active is true;

create view public.public_episode_metadata with (security_barrier = true) as
select e.id, e.catalog_id, e.season_number, e.episode_number, e.title,
       e.image_url, e.audio, e.created_at, e.season_name
from public.episodes as e
join public.catalog as c on c.id = e.catalog_id
where c.is_active is true;

revoke all on public.public_catalog_metadata, public.public_episode_metadata
from public, anon, authenticated;
grant select on public.public_catalog_metadata, public.public_episode_metadata
to anon, authenticated;

commit;
