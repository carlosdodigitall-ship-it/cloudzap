-- Painel admin CloudZap (2026-12-31)
-- Admin único: carlosdodigitall@gmail.com (login normal do Supabase).
-- Rode no SQL Editor do projeto sqeseadczserwzipwiju.

-- 1) Fecha o buraco: a policy antiga "profile own" (for all) deixava o
--    próprio usuário marcar is_admin=true no seu perfil.
drop policy if exists "profile own" on public.profiles;
drop policy if exists "profile select own" on public.profiles;
drop policy if exists "profile insert own" on public.profiles;
drop policy if exists "profile update own" on public.profiles;
create policy "profile select own" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "profile insert own" on public.profiles
  for insert to authenticated with check (auth.uid() = id and (is_admin = false or lower(coalesce(auth.jwt()->>'email','')) = 'carlosdodigitall@gmail.com'));
create policy "profile update own" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id and (is_admin = false or lower(coalesce(auth.jwt()->>'email','')) = 'carlosdodigitall@gmail.com'));

-- 2) Quem já é admin continua; qualquer outro perde o papel.
update public.profiles p set is_admin = false
where p.is_admin = true
  and p.id not in (select id from auth.users where lower(email) = 'carlosdodigitall@gmail.com');

update public.profiles p set is_admin = true
where p.id in (select id from auth.users where lower(email) = 'carlosdodigitall@gmail.com');

-- 3) Novo cadastro: is_admin só se for o e-mail do dono.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  new_org uuid;
begin
  insert into public.profiles(id, full_name, phone, is_admin)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'phone',
    lower(coalesce(new.email,'')) = 'carlosdodigitall@gmail.com'
  )
  on conflict(id) do update set
    full_name = excluded.full_name,
    phone = excluded.phone;

  insert into public.organizations(
    name, owner_id, access_status, trial_ends_at,
    subscription_plan_code, subscription_status
  )
  values (
    coalesce(nullif(new.raw_user_meta_data->>'organization_name',''),'Minha empresa'),
    new.id, 'trial', now() + interval '7 days', 'trial', 'trialing'
  )
  returning id into new_org;

  insert into public.organization_members(organization_id, user_id, role)
  values(new_org, new.id, 'owner')
  on conflict do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;
grant execute on function public.handle_new_user() to service_role;
