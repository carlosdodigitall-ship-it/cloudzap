# CloudZap + OpenWA (QR Code por usuário)

O CloudZap usa o [OpenWA](https://github.com/rmyndharis/OpenWA) (código clonado em
`~/workspace/codigos-abertos/OpenWA`, licença MIT) como gateway de WhatsApp.
Cada organização do CloudZap ganha **uma sessão OpenWA isolada**
(`cloudzap-<organization_id>`), criada no servidor. O usuário logado abre
**WhatsApp** no painel, clica em conectar, escaneia o QR Code real da sessão
dele e, depois de conectado, as cobranças automáticas saem do número dele
para os clientes cadastrados.

> ⚠️ O OpenWA **não é a API oficial da Meta**: ele conecta como aparelho
> vinculado (whatsapp-web.js/Baileys). Existe risco de restrição/banimento do
> número. Oriente cada usuário a usar um número dedicado, aquecer o número,
> enviar só para clientes que esperam a cobrança e evitar disparos em massa.
> O CloudZap já limita cada sessão (gap mínimo de 3s, máx. 60/hora no OpenWA,
> pausa de 3,5s entre cobranças e no máximo 1 lembrete por cobrança/dia).

## O que precisa estar no ar (não roda na Vercel)

O OpenWA é um servidor próprio (NestJS + Chromium ou Baileys) com estado e
sessões persistentes — **não pode rodar dentro da Vercel**. Hospede em uma VPS
(Hostinger, Hetzner, etc.) com Docker, por exemplo:

```bash
git clone https://github.com/rmyndharis/OpenWA.git
cd OpenWA
docker compose -f docker-compose.dev.yml up -d   # API+dashboard na porta 2785
docker exec openwa-api cat /app/data/.api-key    # chave admin gerada no 1º boot
```

Coloque HTTPS na frente (Caddy/Nginx/Cloudflare Tunnel), faça backup do volume
de dados (sessões/credenciais vivem lá) e **não exponha o dashboard do OpenWA
publicamente sem proteção**. Para muitos usuários, prefira
`ENGINE_TYPE=baileys` (leve, ~30–80 MB/sessão, porém maior risco de detecção)
ou `whatsapp-web.js` (padrão, Chromium, ~300–500 MB/sessão, menor risco).
Ative também no OpenWA: `SEND_PACING_ENABLED=true` para tetos diários por sessão.

## Variáveis no CloudZap (Vercel, server-only — nunca NEXT_PUBLIC_)

```env
WHATSAPP_PROVIDER=openwa
OPENWA_API_URL=https://openwa.seudominio.com   # com ou sem /api no fim
OPENWA_API_KEY=<chave do OpenWA>               # ideal: chave OPERATOR dedicada
OPENWA_SESSION_PREFIX=cloudzap                 # opcional
CRON_SECRET=<segredo forte>                    # obrigatório p/ cron em produção
SUPABASE_SERVICE_ROLE_KEY=<service role>       # já necessária nas rotas
```

Sem `OPENWA_API_URL`/`OPENWA_API_KEY`, a tela mostra “Servidor ainda não
configurado” e nenhum QR falso é gerado.

## Fluxo implementado

- `POST /api/whatsapp/connect` — cria/inicia a sessão da organização e devolve o QR real.
- `GET  /api/whatsapp/qr` — QR atual (renova enquanto aguarda leitura).
- `GET  /api/whatsapp/status` — status real no OpenWA (`ready` = conectado) + número.
- `POST /api/whatsapp/send` — envio autenticado pela sessão do próprio usuário.
- `POST /api/whatsapp/test` — mensagem de teste.
- `POST /api/whatsapp/disconnect` — logout da sessão (novo QR para voltar).
- Cobrança manual, automação e cron conferem o status real antes de enviar e
  usam sempre a sessão da organização dona da cobrança.

Segurança: a chave do OpenWA fica só no servidor; o navegador nunca recebe
chave, token de instância nem ID de sessão de outro usuário; IDs/tokens
enviados pelo cliente são ignorados; o QR não é salvo no banco.
