-- Régua de cobrança CloudZap (antes / no dia / atraso) — aditivo, não apaga nada
create table if not exists public.reminder_logs(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  charge_id uuid references public.charges(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  stage text not null,
  channel text not null default 'whatsapp',
  message text,
  sent_at timestamptz default now(),
  created_at timestamptz default now()
);
alter table public.reminder_logs enable row level security;
drop policy if exists "reminder logs org members" on public.reminder_logs;
create policy "reminder logs org members" on public.reminder_logs for all to authenticated using(public.is_org_member(organization_id)) with check(public.is_org_member(organization_id));
