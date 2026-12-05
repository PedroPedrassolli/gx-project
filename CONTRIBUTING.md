# Como contribuir

Leia o `README.md` para a visão geral. Este arquivo resume o que você precisa saber para
mudar o projeto sem quebrar nada.

## O projeto

- **Rails 8.1 em modo API** (`backend/`, Postgres) + **React com Vite e TypeScript**
  (`frontend/`), publicados juntos na Vercel (Vercel Services: site estático + Rails em
  container).
- O código precisa continuar **simples, legível para um dev júnior**: POROs pequenos, nomes
  em inglês e documentação em português. Nada de abstração "para o futuro".
- **Código sem comentários** (ADR 0021): o porquê vai para nomes claros, testes, o PR e as
  ADRs. Ficam só os avisos de licença e atribuição, a versão das Actions fixadas por SHA e as
  diretivas (`#!`, `frozen_string_literal`, `rubocop:disable`).
- **Testes primeiro** para a engine, a economia, a loja e a validação de deck. Nada entra
  na `main` sem teste.

## Fluxo de trabalho (obrigatório)

1. Card no Jira (projeto **GXP**, `pedrassolli.atlassian.net`).
2. Branch `gxp-N-descricao` a partir da `main` → o card vai para "Em andamento".
3. PR pequeno (menos de 400 linhas úteis), com o título começando por `GXP-N:` → "Em análise".
4. **Merge automático** (`.github/workflows/auto-merge.yml`): entra sozinho quando a CI
   passa no commit atual e o PR está atualizado com a `main`. Rótulo `segurar` ou rascunho
   seguram. Depois do merge o card vai para "Concluído".

## Comandos

| Pasta | Comando | Para quê |
| --- | --- | --- |
| `backend` | `bin/build-engine` | Compila a engine de duelo (precisa de g++, ninja e meson ≥ 1.12, do PyPI) |
| `backend` | `bin/rails test` | Testes (cobertura mínima de 100%) |
| `backend` | `bin/rubocop` / `bin/brakeman` / `bin/bundler-audit` | Estilo e segurança |
| `backend` | `bin/rails duel:record_health_check` | Grava de novo o duelo do `/up/engine` (depois de atualizar a engine ou os scripts) |
| `backend` | `bin/rails "duel:benchmark[200]"` | Mede aqui a ação fria e a quente, como o `/up/engine` |
| `backend` | `ROBOT_DUELS=50 bin/rails test test/services/matches/robot_duel_test.rb` | Joga 50 duelos inteiros com decks sorteados do catálogo (na CI são 4), escolhendo ao acaso |
| `backend` | `bin/rails test test/services/matches/bot_duel_test.rb` | O computador dos personagens (`Bots::Player`) contra o robô ao acaso: um duelo com o deck de cada personagem e 6 com o do Yugi, que tem de vencer 5 |
| `backend` | `bin/rails dados:jogo` | Baixa de novo da Yugipedia os dados do jogo para `db/seeds/jogo` (uns 3 minutos; veja o README da pasta). Se o inglês de uma carta mudar, o teste dos dados aponta a tradução do `traducoes.yml` que precisa ser refeita |
| `backend` | `bin/rails dados:cobertura` | Cruza o pool com os scripts da engine e as imagens do YGOPRODeck (depois de atualizar a engine ou os dados) |
| `backend` | `bin/rails catalogo:importar` | Grava no banco o catálogo dos YAML (cartas, pacotes, banlist e conversor); pode rodar de novo |
| `backend` | `bin/rails banco:fechar_api` | Liga o RLS em toda tabela e tira os privilégios dos papéis da API de dados do Supabase; o workflow *Banco de produção* roda depois das migrações |
| `frontend` | `npm test` / `npm run lint` / `npm run typecheck` / `npm run format:check` | Unitários, ESLint, tipos e Prettier |
| `frontend` | `npm run test:e2e` | Playwright + axe contra o build de produção |
| `backend` + `frontend` | `DATABASE_URL=postgres:///gx_e2e RAILS_ENV=test bin/rails db:prepare e2e:preparar`, depois `DATABASE_URL=postgres:///gx_e2e npm run test:e2e:full` | Duelo de ponta a ponta com dois navegadores e o Rails de verdade, num banco só dele (a porta 3000 precisa estar livre) |

## Planos gratuitos (não estourar é obrigatório)

- **GitHub Actions:** repositório público, minutos sem limite. Mesmo assim, todo job tem
  `timeout-minutes` e um push novo cancela a execução anterior.
- **Vercel Hobby:** só uso pessoal e não comercial. Prévias desligadas
  (`git.deploymentEnabled`) e `scripts/vercel-ignorar-build.sh` (no *Ignored Build Step* do
  projeto, não no `vercel.json`) só publica quando muda o que vai para o ar. Cada deploy
  guarda a imagem do container (Function Storage, 10 GB na conta toda): evite pushes
  desnecessários e gems que não são usadas.
- **Jira Free:** sem regras de automação (150 passos/mês). Os cards andam pelo `jira.yml`.
- Antes de usar um serviço novo, confira o limite do plano gratuito e escreva a conta do
  custo mensal no PR. Nunca deixe ligada uma cobrança por excedente. Os limites conferidos
  e o gasto por duelo estão no [ADR 0004](docs/adr/0004-hospedagem.md).
- **Licença:** contribuição entra como AGPL-3.0. Dependência nova só com licença compatível
  (MIT, BSD, ISC, Apache-2.0, MPL-2.0, LGPL, GPL-3.0 ou AGPL-3.0; fontes também com a
  OFL-1.1), conferida no PR ([ADR 0003](docs/adr/0003-agpl.md)).

## Armadilhas conhecidas

- **Engine em submódulos** (`backend/vendor/engine/`): clone com `--recurse-submodules` ou rode
  `git submodule update --init --recursive --depth 1`. Atualizar a engine, os scripts ou o
  BabelCDB é sempre um PR à parte, com os testes de contrato passando (ADR 0001).
- **A engine não embaralha o deck no começo**: a partida embaralha e guarda a ordem. Sem
  isso, o replay não sai igual.
- **`aux.Stringid(código, n)` é `código << 20 | n`** (utility.lua): é o número que chega na
  descrição das perguntas, como a do Destiny Draw.
- **Cobertura no topo do `test_helper.rb`**: ela começa antes de carregar o app, senão os
  arquivos já lidos ficam de fora.
- **Testes num processo só**: com processos paralelos, o Rails precisa de um banco por
  processo e a cobertura precisa ser juntada no fim; com mais de 50 testes, o paralelo
  travou antes de começar (07/11/2026). O token CSRF fica desligado nos testes, como o
  padrão do Rails, e o teste de CSRF liga de novo.
- **Bullet nos testes de API**: uma consulta por item da lista (N+1) ou um `includes` que
  ninguém usa derruba a requisição no teste. Ele só enxerga o N+1 quando a lista tem pelo
  menos dois itens, então teste de rota que lista coisas precisa de dois ou mais. Nos testes
  de serviço ele não roda: o que vale é o teste da rota que usa o serviço.
- **Marcador de pular a CI** (colchetes + `skip ci`) em **qualquer** mensagem de commit pula a
  CI de push e de pull request. Nunca cite o marcador em commits nem no corpo do PR.
- **Merge pelo `GITHUB_TOKEN` não dispara workflows**: por isso o `auto-merge.yml` move o
  card do Jira sozinho.
- Workflows disparados por `workflow_run` ou `status` só usam a versão que está na `main`.
- **Workflows conferidos pela CI** com o actionlint e o zizmor (segurança). Localmente:
  `pipx run zizmor==1.32.0 --offline --min-severity medium .github/workflows`. Todo
  `actions/checkout` leva `persist-credentials: false`, a permissão de escrita fica no job
  que usa, e texto que vem de PR ou de saída de passo entra no script por `env`, nunca com
  `${{ }}` dentro do `run`.
- **Actions fixadas pelo SHA do commit**, com a versão num comentário. Não troque por `@v7`:
  uma tag pode ser movida para outro código. O Dependabot atualiza o SHA e o comentário juntos.
- **TypeScript 7:** o `typescript-eslint` ainda pede menos que 6.1
  (`npm view typescript-eslint peerDependencies`), então o `dependabot.yml` ignora a versão
  maior do TypeScript (o PR #2 quebrou o lint e a checagem de tipos). Quando o
  `typescript-eslint` aceitar o 7, apague a regra e atualize os dois juntos.
- **`overrides` no `frontend/package.json`**: força o `minimatch` 11 (alerta
  GHSA-g3hv-75wg-m249) enquanto o ESLint ainda pede o 10. Quando o ESLint passar a pedir o
  11 (`npm view eslint dependencies.minimatch`), apague o override.
- **Rodapé automático**: o `rodape-pr.yml` tira sozinho do corpo de PRs e comentários o
  rodapé que ferramentas acrescentam ao criar o texto pela API.
- **Segredos** (`SECRET_KEY_BASE`, `DATABASE_PASSWORD`, `ABLY_API_KEY`, tokens) ficam só nos painéis da
  Vercel e do GitHub. Nunca no repositório, em issue ou em PR. Sem a `ABLY_API_KEY`, os eventos
  de tempo real ficam na memória (ADR 0002). A `DATABASE_PASSWORD` vai só no GitHub: o workflow
  *Banco de produção* copia para a Vercel. O `CLOUDFLARE_API_TOKEN` (só Cloudflare Pages: Editar)
  e o `CLOUDFLARE_ACCOUNT_ID` também ficam só no GitHub, para o workflow *Imagens das cartas*.
  Os do Brevo (`BREVO_SMTP_LOGIN`, `BREVO_SMTP_KEY` e `MAIL_FROM`) vão no GitHub, e o workflow
  *E-mail na Vercel* copia para a Vercel e publica de novo. A `BACKUP_PASSPHRASE` fica só no
  GitHub: é a senha que criptografa o backup semanal (veja o README). O `SLACK_WEBHOOK_URL`
  (webhook de entrada do Slack para o #gx-project) fica só na Vercel, como Sensitive: sem ele,
  o report de problema fica só no admin (ADR 0017). Quem usa cada um, como trocar e o que
  fazer se um vazar: [docs/SEGREDOS.md](docs/SEGREDOS.md).
- **Tabela nova no banco**: o Supabase publica o schema `public` na API de dados dele. O
  workflow *Banco de produção* fecha a tabela sozinho depois da migração (`banco:fechar_api`,
  GXP-92). Não crie política de RLS nem use a API do Supabase: o Rails conecta como dono das
  tabelas, e o dono não passa pelo RLS.
- **Valor fixo novo numa coluna com lista** (papel, faixa de idade, seção do deck, ação do
  admin, motivo e situação do report, modo e situação da sala, situação e tempos da partida,
  modo da corrente): além da constante do modelo, uma migração troca o CHECK do banco
  (`tabela_coluna_check`). O `FixedValuesTest` compara os dois e falha até a migração existir.
- **Tabela nova ligada à conta** entra na exportação dos dados (`Accounts::DataExport`) e na
  exclusão da conta (LGPD): o teste das duas falha até ela entrar.
- Não apague dados permanentemente (branches, issues, cards, imagens, deploys) sem o Pedro pedir.
