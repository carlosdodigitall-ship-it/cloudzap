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

## Planos e Stripe (assinatura no cartão)
Planos comerciais (página de vendas e `/assinatura`, fonte única em `lib/plans.ts`):
- **Teste Grátis**: 7 dias, até 10 clientes, sem cartão
- **Mensal**: R$ 24,90/mês, até 500 clientes
- **Premium**: R$ 35,00/mês, clientes ilimitados
- **Anual**: R$ 250,00/ano, clientes ilimitados

Checkout de assinatura via Stripe Checkout (cartão: Visa, Mastercard, Elo e outras bandeiras conforme a conta), webhook em `/api/stripe/webhook` ativando o plano na organização e portal do cliente em `/api/stripe/portal`. Limite de clientes por plano aplicado no cadastro de clientes.

### Passo do dono para ativar a cobrança real
1. Stripe Dashboard > Product catalog > Add product: **CloudZap — Gestor de Cobrança**
2. Crie 3 preços recorrentes nesse produto: R$ 24,90/mês, R$ 35,00/mês e R$ 250,00/ano (BRL)
3. Copie os IDs `price_...` de cada preço
4. Vercel > Project Settings > Environment Variables, adicione:
   - `STRIPE_SECRET_KEY` (Developers > API keys > Secret key)
   - `STRIPE_PRICE_MENSAL` = price do R$ 24,90/mês
   - `STRIPE_PRICE_PREMIUM` = price do R$ 35,00/mês
   - `STRIPE_PRICE_ANUAL` = price do R$ 250,00/ano
5. Stripe Dashboard > Developers > Webhooks > Add endpoint: `https://cloudzapweb.site/api/stripe/webhook`, eventos `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`. Copie o **Signing secret** para `STRIPE_WEBHOOK_SECRET` na Vercel.
6. Stripe Dashboard > Settings > Billing > Customer portal: ative o portal (trocar cartão/cancelar).
7. Redeploy na Vercel e teste uma assinatura.

Sem essas variáveis, os botões de assinar mostram erro claro de configuração — nenhuma cobrança é feita.
