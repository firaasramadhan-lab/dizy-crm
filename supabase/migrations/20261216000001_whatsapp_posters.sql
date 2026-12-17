-- WhatsApp template poster support and sender number setting.
alter table public.message_templates
  add column if not exists poster_url text;

alter table public.app_settings
  add column if not exists whatsapp_number text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('whatsapp-posters', 'whatsapp-posters', true, 5242880, array['image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "team upload WhatsApp posters" on storage.objects;
create policy "team upload WhatsApp posters" on storage.objects for insert to authenticated
with check (bucket_id = 'whatsapp-posters' and public.is_team_member());

drop policy if exists "team update WhatsApp posters" on storage.objects;
create policy "team update WhatsApp posters" on storage.objects for update to authenticated
using (bucket_id = 'whatsapp-posters' and public.is_team_member())
with check (bucket_id = 'whatsapp-posters' and public.is_team_member());

drop policy if exists "team delete WhatsApp posters" on storage.objects;
create policy "team delete WhatsApp posters" on storage.objects for delete to authenticated
using (bucket_id = 'whatsapp-posters' and public.is_team_member());
