-- Only explicitly invited Auth users receive a CRM profile.
-- This is defense-in-depth while public sign-ups are disabled in Supabase Auth settings.
create or replace function public.create_profile_for_invited_user()
returns trigger language plpgsql security definer set search_path = public, auth
as $$
begin
  if new.invited_at is null then
    return new;
  end if;

  insert into public.profiles (id, nama, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'nama', split_part(new.email, '@', 1)), 'staff')
  on conflict (id) do nothing;
  return new;
end;
$$;
