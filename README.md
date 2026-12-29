# CloudZap

SaaS de gestão de clientes, produtos/planos, cobranças recorrentes e financeiro, com cobrança pelo WhatsApp. Visual azul/verde suave.

## O que tem
- Página de vendas (`app/page.tsx`) com planos, recursos e CTA para cadastro
- Cadastro e login reais via Supabase Auth (`app/cadastro`, `app/login`)
- App com barra lateral: Dashboard, CRM, Clientes, Produtos, Planos, Cobranças, Recorrências, Financeiro, Relatórios, WhatsApp, Integrações e Configurações
- Banco Supabase com tabelas e RLS por organização/dono (`supabase/schema.sql`): profiles, organizations, plans, products, customers, charges, transactions e demais tabelas do sistema
- Mensagens de cobrança pelo WhatsApp e automação de cobranças (cron)

## Stack
Next.js + TypeScript + Tailwind CSS + Supabase + Stripe + WhatsApp (Evolution/Z-API/PAPI).

## Supabase
Projeto próprio do CloudZap (separado da NectoPay), referência no `.env.example`.
Para recriar o banco: Supabase Dashboard > SQL Editor > cole `supabase/schema.sql` > Run.

### Tirar a confirmação de e-mail (passo do dono, no painel)
1. Abra o projeto no Supabase Dashboard
2. Authentication > Providers > Email
3. Desligue **Confirm email** e salve
4. Authentication > URL Configuration: Site URL = domínio de produção; Redirect URLs com `/auth/confirm`
Assim o cadastro entra direto, sem precisar confirmar pelo e-mail. Detalhes em `supabase/EMAIL-CONFIG.md`.

## Variáveis de ambiente
Veja `.env.example` e configure na Vercel (Project Settings > Environment Variables). Nunca exponha chaves secretas no frontend nem no GitHub.

## Rodar local
```bash
npm install
npm run dev
```
