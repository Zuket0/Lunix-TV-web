begin;

drop policy "Permitir eliminar personajes" on public.characters;
drop policy "Permitir insertar personajes" on public.characters;
revoke insert, update, delete on public.characters from anon;

create policy "LunixTV admin inserts characters"
on public.characters for insert to authenticated
with check (exists (
  select 1 from public.user_data
  where user_id = (select auth.uid()) and role = 'admin'
));

create policy "LunixTV admin deletes characters"
on public.characters for delete to authenticated
using (exists (
  select 1 from public.user_data
  where user_id = (select auth.uid()) and role = 'admin'
));

drop policy "Permitir borrar avatares" on storage.objects;
drop policy "Permitir subir avatares" on storage.objects;

create policy "LunixTV admin uploads avatars"
on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and exists (
  select 1 from public.user_data
  where user_id = (select auth.uid()) and role = 'admin'
));

create policy "LunixTV admin reads avatar objects"
on storage.objects for select to authenticated
using (bucket_id = 'avatars' and exists (
  select 1 from public.user_data
  where user_id = (select auth.uid()) and role = 'admin'
));

create policy "LunixTV admin deletes avatars"
on storage.objects for delete to authenticated
using (bucket_id = 'avatars' and exists (
  select 1 from public.user_data
  where user_id = (select auth.uid()) and role = 'admin'
));

commit;
