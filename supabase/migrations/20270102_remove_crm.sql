-- CloudZap é somente gestor de cobrança: remove tabelas do CRM antigo.
drop table if exists public.crm_activities cascade;
drop table if exists public.crm_deals cascade;
