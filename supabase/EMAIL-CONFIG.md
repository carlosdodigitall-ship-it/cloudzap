# CloudZap — confirmação de e-mail DESLIGADA

Decisão do dono (2026-12-29): cadastro sem confirmação de e-mail, entra direto.

## Passo no Supabase Dashboard (só o dono faz)
1. Abra o projeto do CloudZap no Supabase
2. Authentication > Providers > Email
3. Desligue **Confirm email** e salve
4. Authentication > URL Configuration: Site URL = domínio de produção e Redirect URLs com `https://SEU-DOMINIO/auth/confirm` e `http://localhost:3000/auth/confirm`

Com isso, `signUp` já devolve sessão e o usuário cai no dashboard sem abrir e-mail.
Se um dia quiser voltar a confirmar, religue **Confirm email** no mesmo lugar e use o template em `supabase/templates/confirm-signup.html`.

## Segurança
A senha do cadastro nunca é enviada por e-mail.
