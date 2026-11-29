# Segredos

Onde cada segredo fica, quem usa e como trocar. Nenhum valor entra no repositório, em issue,
em PR, no Jira ou no Slack: quem gera e cola é o Pedro, direto no painel de cada serviço.
As decisões por trás disto estão no [ADR 0020](adr/0020-infraestrutura.md).

## Lista

| Segredo | Onde fica | Quem usa | Como trocar |
| --- | --- | --- | --- |
| `DATABASE_PASSWORD` | GitHub (secret) e Vercel (sensível) | o Rails em produção e os workflows *Banco de produção* e *Backup do banco* | Supabase → Project Settings → Database → Reset database password. Cole no secret do GitHub, rode o *Banco de produção* (ele copia para a Vercel) e faça um Redeploy do último deploy na Vercel. |
| `SECRET_KEY_BASE` | Vercel (sensível) | o Rails: assina o cookie da sessão e os links dos e-mails | Gere outro com `openssl rand -hex 64`, troque na Vercel (Settings → Environment Variables) e faça um Redeploy. Todo mundo sai da conta e os links de e-mail já mandados param de valer. |
| `ABLY_API_KEY` | Vercel (sensível) e GitHub (secret) | o Rails, que assina os tokens do tempo real e publica os eventos; o workflow *Teste do Ably* | Ably → o app → API Keys → nova chave só com publish e subscribe em `private:user:*`. Troque na Vercel e no GitHub, faça um Redeploy, rode o *Teste do Ably* e revogue a chave antiga. |
| `BREVO_SMTP_LOGIN`, `BREVO_SMTP_KEY`, `MAIL_FROM` | GitHub (secrets) e Vercel (sensíveis) | o Rails: e-mail de confirmação e de troca de senha | Brevo → SMTP & API → SMTP → nova chave SMTP. Cole no secret e rode o *E-mail na Vercel* (ele copia e publica de novo). Depois apague a chave antiga no Brevo. |
| `BACKUP_PASSPHRASE` | GitHub (secret) | o *Backup do banco*, que criptografa e testa a restauração | Gere uma senha nova no gerenciador de senhas e troque o secret. Guarde a antiga por 30 dias: os backups feitos com ela só abrem com ela. |
| `VERCEL_TOKEN` | GitHub (secret) | *Banco de produção*, *E-mail na Vercel* e *Imagens da Vercel* | vercel.com → Account Settings → Tokens → novo token só do time do projeto, com validade. Troque o secret e apague o antigo. |
| `JIRA_EMAIL`, `JIRA_API_TOKEN` | GitHub (secrets) | *Jira* e *Auto-merge*, que movem o card | id.atlassian.com → Security → API tokens → novo token. Troque o secret e revogue o antigo. |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub (secrets) | *Imagens das cartas*, que publica no Cloudflare Pages | dash.cloudflare.com → My Profile → API Tokens → novo token só com Conta → Cloudflare Pages → Editar, nesta conta. Troque o secret e apague o antigo. O ID da conta não é segredo, mas fica junto. |
| `SLACK_WEBHOOK_URL` (opcional) | Vercel (sensível) | o aviso de report novo no #gx-project | No app do Slack que tem o webhook → Incoming Webhooks → novo endereço. Troque na Vercel, faça um Redeploy e apague o antigo. |

Não são segredos (ficam como variável comum): `DATABASE_HOST` e `DATABASE_USER` (variáveis do
GitHub), `DATABASE_PORT` e `DATABASE_NAME` (Vercel) e o `APP_URL`, que fica sem valor para os
links dos e-mails irem para o domínio de produção.

Variável nova na Vercel que for segredo entra como **Sensitive**: depois de salva, nem o painel
mostra o valor.

## Vazou um segredo

1. **Troque primeiro**, pelo passo da tabela. Apagar o commit ou a mensagem não resolve: o
   repositório é público e alguém já pode ter copiado.
2. **Revogue o antigo** no painel do serviço.
3. **Procure uso estranho** desde a hora do vazamento: Supabase (Logs e o tamanho do banco),
   Vercel (Logs, que guardam só a última hora), Ably (Stats), Brevo (Logs dos e-mails),
   Cloudflare (Audit Log) e GitHub (Settings → Security log e a aba Actions).
4. Se foi a senha do banco ou o `SECRET_KEY_BASE`, confira quem é admin (`users.role`) e as
   últimas ações do admin: com eles, dá para mexer em qualquer dado.
5. Anote num card do Jira o que vazou, quando, o que foi trocado e o que os logs mostraram.

O GitHub barra o push de token conhecido (push protection) e avisa dos que já entraram
(secret scanning). Senha comum ele não reconhece: confira o diff antes de cada commit.

## Conferir nos painéis

A cada três meses, ou depois de mexer em algum serviço:

- **Todas as contas** (GitHub, Vercel, Supabase, Cloudflare, Brevo, Ably, Atlassian e Slack):
  verificação em duas etapas ligada.
- **GitHub** → Settings → Advanced Security: secret scanning, push protection, CodeQL na
  configuração padrão e o aviso privado de vulnerabilidade ligados. Settings → Rules: o
  ruleset da `main` ativo.
- **Vercel** → o projeto → Settings → Deployment Protection: Standard Protection. Environment
  Variables: os segredos como Sensitive.
- **Supabase** → Advisors (Security e Performance) sem aviso novo; Data API desligada;
  cadastro do Supabase Auth desligado; Database → Settings → Enforce SSL ligado.
- **Cloudflare** → API Tokens: o token do projeto só com Cloudflare Pages → Editar.
- **Brevo** → SMTP & API: só a chave SMTP em uso, nenhuma chave de API sobrando.
- **Ably** → API Keys: a chave do app só com publish e subscribe em `private:user:*`.
