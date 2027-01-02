-- OpenWA: uma sessão isolada por organização (QR Code do próprio usuário).
alter table public.whatsapp_instances alter column provider set default 'openwa';
comment on table public.whatsapp_instances is
  'Sessão WhatsApp por organização. provider=openwa: instance_id é o nome/UUID da sessão no servidor OpenWA; token/client_token não são usados.';
-- QR é efêmero e sensível: não manter cópias antigas no banco.
update public.whatsapp_instances set qr_code = null where qr_code is not null;
create index if not exists idx_whatsapp_instances_provider on public.whatsapp_instances(provider);
