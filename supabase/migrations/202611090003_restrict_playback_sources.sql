begin;

-- Run only after the metadata-only application is deployed and verified.
drop policy "LunixTV read active catalog" on public.catalog;
drop policy "Permitir lectura publica de capitulos" on public.episodes;
drop policy "Permitir lectura publica de episodios" on public.episodes;

create policy "LunixTV admin reads episode sources"
on public.episodes for select to authenticated
using (
  exists (
    select 1
    from public.user_data as u
    where u.user_id = (select auth.uid()) and u.role = 'admin'
  )
);

commit;
