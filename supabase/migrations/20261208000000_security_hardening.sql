-- Security hardening for DGG NexusHub.
-- Written against the live schema on 2026-12-08. Safe to run more than once.
--
-- 1. Stop anonymous (signed-out) visitors reading emails, phone numbers,
--    wallet balances and startup contact details.
-- 2. Stop signed-in users promoting themselves (role, status, tier, wallet).
-- 3. Give user_bank_accounts owner-only Row Level Security.

begin;

-- ---------------------------------------------------------------------------
-- Helper: is the current caller an admin? SECURITY DEFINER so it can read
-- profiles regardless of RLS, without granting the caller that access.
-- ---------------------------------------------------------------------------
create or replace function public.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.current_user_is_admin() from public, anon;
grant execute on function public.current_user_is_admin() to authenticated, service_role;

-- True for the service-role key (our API routes) and the SQL editor.
create or replace function public.is_privileged_caller()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'role', '') = 'service_role'
      or current_user in ('postgres', 'supabase_admin', 'service_role')
      or public.current_user_is_admin();
$$;

revoke all on function public.is_privileged_caller() from public, anon;
grant execute on function public.is_privileged_caller() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1. Anonymous access: column allowlists.
--    The public portfolio page (/portfolio/[subdomain]) needs exactly these.
--    RLS still applies on top of these grants.
-- ---------------------------------------------------------------------------
revoke select, insert, update, delete on public.profiles from anon;
grant select (id, first_name, last_name, avatar_url) on public.profiles to anon;

revoke select, insert, update, delete on public.intern_profiles from anon;
grant select (
  id, nhc_id, subdomain_handle, portfolio_template, headline, headline_description,
  bio, skills, skills_specialization, projects, social_links, tier, institution,
  discipline, education_level, specialization_track, state_of_residence,
  verified_cert_id, ongoing_assignments, sprint_attendance_score
) on public.intern_profiles to anon;

revoke select, insert, update, delete on public.startup_profiles from anon;
grant select (
  id, company_name, business_category, website_url, linkedin_url,
  company_summary, core_services, target_audience, is_verified_partner, nhc_id
) on public.startup_profiles to anon;

-- ---------------------------------------------------------------------------
-- 2. Privilege escalation guards.
--    The browser updates its own profile rows directly, so without these a
--    user could set role = 'admin' or top up wallet_balance from DevTools.
-- ---------------------------------------------------------------------------
create or replace function public.guard_profiles_privileged_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if public.is_privileged_caller() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Accounts are created by the register API routes (service role).
    -- A user-side insert may only ever create an ordinary intern profile.
    new.role := 'intern';
    new.status := 'active';
  else
    new.role := old.role;
    new.status := old.status;
    new.email := old.email;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profiles_privileged_columns on public.profiles;
create trigger guard_profiles_privileged_columns
  before insert or update on public.profiles
  for each row execute function public.guard_profiles_privileged_columns();

create or replace function public.guard_intern_profiles_privileged_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if public.is_privileged_caller() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.wallet_balance := 0;
    new.referral_clicks := 0;
    new.tier := 'Apprentice (Newbie: 3-month trial)';
    new.verified_cert_id := null;
  else
    new.verified_cert_id := old.verified_cert_id;
    new.wallet_balance := old.wallet_balance;
    new.referral_clicks := old.referral_clicks;
    new.tier := old.tier;
    new.nhc_id := coalesce(old.nhc_id, new.nhc_id);
    new.sprint_attendance_score := old.sprint_attendance_score;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_intern_profiles_privileged_columns on public.intern_profiles;
create trigger guard_intern_profiles_privileged_columns
  before insert or update on public.intern_profiles
  for each row execute function public.guard_intern_profiles_privileged_columns();

create or replace function public.guard_startup_profiles_privileged_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if public.is_privileged_caller() then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.is_verified_partner := old.is_verified_partner;
    new.active_interns_count := old.active_interns_count;
    new.rc_number := old.rc_number;
  else
    new.is_verified_partner := false;
    new.active_interns_count := 0;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_startup_profiles_privileged_columns on public.startup_profiles;
create trigger guard_startup_profiles_privileged_columns
  before insert or update on public.startup_profiles
  for each row execute function public.guard_startup_profiles_privileged_columns();

-- ---------------------------------------------------------------------------
-- 3. user_bank_accounts: owners manage their own, admins can read all.
--    (The wallet page now stores payout accounts here instead of localStorage.)
-- ---------------------------------------------------------------------------
alter table public.user_bank_accounts enable row level security;

drop policy if exists "bank_accounts_owner_select" on public.user_bank_accounts;
create policy "bank_accounts_owner_select" on public.user_bank_accounts
  for select to authenticated
  using (user_id = auth.uid() or public.current_user_is_admin());

drop policy if exists "bank_accounts_owner_insert" on public.user_bank_accounts;
create policy "bank_accounts_owner_insert" on public.user_bank_accounts
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "bank_accounts_owner_update" on public.user_bank_accounts;
create policy "bank_accounts_owner_update" on public.user_bank_accounts
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "bank_accounts_owner_delete" on public.user_bank_accounts;
create policy "bank_accounts_owner_delete" on public.user_bank_accounts
  for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.user_bank_accounts from anon;

commit;
