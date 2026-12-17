-- Posters in the public bucket are intentionally public so they can be shared from the static CRM.
drop policy if exists "public read WhatsApp posters" on storage.objects;
create policy "public read WhatsApp posters" on storage.objects for select to anon, authenticated
using (bucket_id = 'whatsapp-posters');
