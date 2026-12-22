-- Protect public.profiles.role against client-side privilege escalation.
--
-- The existing RLS policy "profiles_update_own" allows signed-in users to update
-- their own row in public.profiles (e.g., display_name, preferred_locale).
-- Without a column-level guard, an authenticated user could send an UPDATE setting
-- role = 'super_admin'.
--
-- This BEFORE UPDATE trigger rejects any change to profiles.role unless the caller
-- is the Supabase service role (JWT claim role = 'service_role') or a database
-- admin/owner role (postgres, supabase_admin, service_role).

create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  if new.role is distinct from old.role then
    if jwt_role <> 'service_role'
      and current_user not in ('postgres', 'supabase_admin', 'service_role')
    then
      raise exception 'Insufficient privileges to change profiles.role'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_role on public.profiles;

create trigger trg_profiles_protect_role
before update on public.profiles
for each row
execute function public.prevent_profile_role_change();

-- =============================================================================
-- How to verify this migration in Supabase SQL Editor / psql:
--
-- 1. Simulate an authenticated user attempting to self-promote (MUST FAIL with 42501):
--    begin;
--      set local role authenticated;
--      set local request.jwt.claims = '{"sub":"<user-uuid>","role":"authenticated"}';
--      update public.profiles set role = 'super_admin' where id = '<user-uuid>';
--    rollback;
--
-- 2. Simulate an authenticated user updating display_name / preferred_locale (MUST SUCCEED):
--    begin;
--      set local role authenticated;
--      set local request.jwt.claims = '{"sub":"<user-uuid>","role":"authenticated"}';
--      update public.profiles
--        set display_name = 'New Name', preferred_locale = 'en'
--        where id = '<user-uuid>';
--    rollback;
--
-- 3. Simulate a service-role admin promotion (MUST SUCCEED):
--    begin;
--      set local role service_role;
--      set local request.jwt.claims = '{"role":"service_role"}';
--      update public.profiles set role = 'content_manager' where id = '<user-uuid>';
--    rollback;
-- =============================================================================
