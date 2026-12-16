-- Dizy CRM — jalankan seluruh file ini di Supabase SQL Editor.
-- Keamanan: project harus mematikan pendaftaran publik di Auth settings.
-- Jangan mengandalkan anon key sebagai kontrol admin; tabel bisnis dilindungi RLS.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nama text not null default '',
  role text not null default 'staff' check (role in ('admin', 'staff')),
  created_at timestamptz not null default now()
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(trim(nama)) between 1 and 150),
  phone_e164 text not null unique check (phone_e164 ~ '^62[0-9]{8,13}$'),
  catatan text not null default '',
  consent_whatsapp boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.workshops (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(trim(nama)) between 1 and 150),
  product text not null default '',
  tanggal date not null,
  lokasi text not null default '',
  harga numeric(12,2) check (harga is null or harga >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (customer_id, workshop_id)
);

create table if not exists public.message_templates (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(trim(nama)) between 1 and 120),
  isi text not null check (char_length(trim(isi)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table if not exists public.message_log (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  template_id uuid references public.message_templates(id) on delete set null,
  dikirim_oleh uuid not null references public.profiles(id),
  waktu timestamptz not null default now(),
  status text not null default 'terkirim' check (status in ('terkirim', 'gagal'))
);

create table if not exists public.app_settings (
  id boolean primary key default true check (id),
  tahun_status integer not null default extract(year from now())::integer check (tahun_status between 2000 and 2200),
  mode_status text not null default 'tahun_kalender' check (mode_status in ('tahun_kalender', '12_bulan_terakhir')),
  created_at timestamptz not null default now()
);
insert into public.app_settings (id) values (true) on conflict (id) do nothing;

create or replace view public.customer_status with (security_invoker = true) as
select c.id, c.nama,
  case
    when count(r.id) filter (where case when s.mode_status = 'tahun_kalender' then w.tanggal < make_date(s.tahun_status + 1, 1, 1) else w.tanggal <= current_date end) = 0 then 'Belum pernah'
    when count(r.id) filter (where case when s.mode_status = 'tahun_kalender' then w.tanggal >= make_date(s.tahun_status, 1, 1) and w.tanggal < make_date(s.tahun_status + 1, 1, 1) else w.tanggal > (current_date - interval '12 months')::date and w.tanggal <= current_date end) > 0
     and count(r.id) filter (where case when s.mode_status = 'tahun_kalender' then w.tanggal < make_date(s.tahun_status, 1, 1) else w.tanggal <= (current_date - interval '12 months')::date end) > 0 then 'Aktif'
    when count(r.id) filter (where case when s.mode_status = 'tahun_kalender' then w.tanggal >= make_date(s.tahun_status, 1, 1) and w.tanggal < make_date(s.tahun_status + 1, 1, 1) else w.tanggal > (current_date - interval '12 months')::date and w.tanggal <= current_date end) > 0 then 'Baru'
    else 'Lama'
  end as status
from public.customers c
cross join public.app_settings s
left join public.registrations r on r.customer_id = c.id
left join public.workshops w on w.id = r.workshop_id
group by c.id, c.nama, s.mode_status, s.tahun_status;

create or replace function public.is_team_member()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid()); $$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;

create or replace function public.create_profile_for_invited_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, nama, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'nama', split_part(new.email, '@', 1)), 'staff')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute procedure public.create_profile_for_invited_user();

alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.workshops enable row level security;
alter table public.registrations enable row level security;
alter table public.message_templates enable row level security;
alter table public.message_log enable row level security;
alter table public.app_settings enable row level security;
grant select, insert, update, delete on public.profiles, public.customers, public.workshops, public.registrations, public.message_templates, public.message_log, public.app_settings to authenticated;
grant select on public.customer_status to authenticated;

-- Seluruh tabel bisnis hanya terbaca/tertulis oleh user yang punya profiles.
create policy "team read profiles" on public.profiles for select to authenticated using (public.is_team_member());
create policy "admin update profiles" on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "team read customers" on public.customers for select to authenticated using (public.is_team_member());
create policy "team add customers" on public.customers for insert to authenticated with check (public.is_team_member());
create policy "team update customers" on public.customers for update to authenticated using (public.is_team_member()) with check (public.is_team_member());
create policy "admin delete customers" on public.customers for delete to authenticated using (public.is_admin());
create policy "team read workshops" on public.workshops for select to authenticated using (public.is_team_member());
create policy "team add workshops" on public.workshops for insert to authenticated with check (public.is_team_member());
create policy "team update workshops" on public.workshops for update to authenticated using (public.is_team_member()) with check (public.is_team_member());
create policy "admin delete workshops" on public.workshops for delete to authenticated using (public.is_admin());
create policy "team read registrations" on public.registrations for select to authenticated using (public.is_team_member());
create policy "team add registrations" on public.registrations for insert to authenticated with check (public.is_team_member());
create policy "team update registrations" on public.registrations for update to authenticated using (public.is_team_member()) with check (public.is_team_member());
create policy "admin delete registrations" on public.registrations for delete to authenticated using (public.is_admin());
create policy "team read templates" on public.message_templates for select to authenticated using (public.is_team_member());
create policy "team add templates" on public.message_templates for insert to authenticated with check (public.is_team_member());
create policy "team update templates" on public.message_templates for update to authenticated using (public.is_team_member()) with check (public.is_team_member());
create policy "admin delete templates" on public.message_templates for delete to authenticated using (public.is_admin());
create policy "team read message log" on public.message_log for select to authenticated using (public.is_team_member());
create policy "team add message log" on public.message_log for insert to authenticated with check (public.is_team_member() and dikirim_oleh = auth.uid());
create policy "team read settings" on public.app_settings for select to authenticated using (public.is_team_member());
create policy "admin update settings" on public.app_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Batasi pendaftaran mandiri: matikan "Enable sign ups" di Supabase Auth.
-- Role admin pertama: undang user dari Dashboard, lalu ubah role lewat SQL:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'email-admin-anda');
