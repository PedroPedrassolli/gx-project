# Como contribuir

Leia o `README.md` para a visão geral. Este arquivo resume o que você precisa saber para
mudar o projeto sem quebrar nada.

## O projeto

- **Rails 8.1 em modo API** (`backend/`, Postgres) + **React com Vite e TypeScript**
  (`frontend/`), publicados juntos no Google Cloud Run (um serviço com dois containers: Caddy com o
  site estático e o Rails).
- O código precisa continuar **simples, legível para um dev júnior**: POROs pequenos, nomes
  em inglês e documentação em português. Nada de abstração "para o futuro".
- **Convenções de código** (ADR 0022): idioma, onde mora cada coisa no backend e no front, testes
  e dependências.
- **Código sem comentários** (ADR 0021), no backend e no front: o porquê vai para nomes
  claros, testes, o PR e as ADRs (os cuidados do front ficam na ADR 0015). Ficam só os avisos
  de licença e atribuição, a versão das Actions fixadas por SHA e as diretivas (`#!`,
  `frozen_string_literal`, `rubocop:disable`, `shellcheck`, `zizmor`, `eslint-disable`,
  `@ts-expect-error`).
- **Testes primeiro** para a engine, a economia, a loja e a validação de deck. Nada entra
  na `main` sem teste.

## Fluxo de trabalho (obrigatório)

1. Card no Jira (projeto **GXP**, `pedrassolli.atlassian.net`).
2. Branch `gxp-N-descricao` a partir da `main` → o card vai para "Em andamento".
3. PR pequeno (menos de 400 linhas úteis), com o título começando por `GXP-N:` → "Em análise".
4. **Merge automático** (`.github/workflows/auto-merge.yml`): entra sozinho quando a CI
   passa no commit atual e o PR está atualizado com a `main`; atrás dela, a fila atualiza
   sozinha. Rótulo `segurar` ou rascunho seguram. Depois do merge o card vai para "Concluído".

## Comandos

| Pasta | Comando | Para quê |
| --- | --- | --- |
| `backend` | `bin/build-engine` | Compila a engine de duelo (precisa de g++, ninja e meson ≥ 1.12, do PyPI) |
| `backend` | `bin/rails test` | Testes (cobertura mínima de 100%) |
| `backend` | `bin/ci` | Os passos do backend na CI, em sequência: `bin/setup`, RuboCop, bundler-audit, Brakeman, testes e as seeds de novo no banco de teste (`config/ci.rb`) |
| `backend` | `bin/rubocop` / `bin/brakeman` / `bin/bundler-audit` | Estilo e segurança |
| `backend` | `bin/rails duel:record_health_check` | Grava de novo o duelo do `/up/engine` (depois de atualizar a engine ou os scripts) |
| `backend` | `bin/rails "duel:benchmark[200]"` | Mede aqui a ação fria e a quente, como o `/up/engine` |
| `backend` | `ROBOT_DUELS=50 bin/rails test test/services/matches/robot_duel_test.rb` | Joga 50 duelos inteiros com decks sorteados do catálogo (na CI são 4), escolhendo ao acaso |
| `backend` | `bin/rails test test/services/matches/bot_duel_test.rb` | O computador dos personagens (`Bots::Player` e, nos grupos com `ensaia: true`, `Bots::Planner`, que ensaia o turno) contra o robô ao acaso: um duelo com o deck de cada personagem e 6 com o do Yugi, que tem de vencer 5 (uns 2 minutos) |
| `backend` | `bin/rails dados:jogo` | Baixa de novo da Yugipedia os dados do jogo para `db/seeds/jogo` (uns 3 minutos; veja o README da pasta). Se o inglês de uma carta mudar, o teste dos dados aponta a tradução do `traducoes.yml` que precisa ser refeita |
| `backend` | `bin/rails dados:cobertura` | Cruza o pool com os scripts da engine e as imagens do YGOPRODeck (depois de atualizar a engine ou os dados) |
| `backend` | `bin/rails "dados:cartas_do_dm[pasta]"` | Refaz a lista das cartas da era DM, com a mesma pasta do `dados:novas_eras` |
| `backend` | `bin/rails "dados:novas_eras[pasta]"` | Monta o `novas_eras.yml` com as cartas até o Arc-V; a pasta é a `data/cards` de um clone do yaml-yugi |
| `backend` | `bin/rails "dados:decks_prontos[pasta]"` | Refaz o `decks_prontos.yml`, de onde a montagem automática aprende quais cartas jogam juntas; a pasta é a mesma |
| `backend` | `bin/rails catalogo:importar` | Grava no banco o catálogo dos YAML (cartas, pacotes, banlist e conversor); pode rodar de novo |
| `backend` | `bin/rails banco:fechar_api` | Liga o RLS em toda tabela e tira os privilégios dos papéis da API de dados do Supabase; o workflow *Banco de produção* roda depois das migrações |
| `frontend` | `npm test` / `npm run lint` / `npm run typecheck` / `npm run format:check` | Unitários, ESLint, tipos e Prettier |
| `frontend` | `npm run test:e2e` | Playwright + axe contra o build de produção |
| `frontend` | `npm run build && npm run budget` | Build de produção e o orçamento de tamanho (JS da primeira tela até 140 KB, CSS até 18 KB e o maior pedaço carregado depois até 40 KB, em gzip) |
| `frontend` | `node scripts/icones.ts` | Desenha de novo os ícones do app instalado (`public/icones/`) com o Chromium do Playwright (ADR 0019) |
| `backend` + `frontend` | `DATABASE_URL=postgres:///gx_e2e RAILS_ENV=test bin/rails db:prepare e2e:preparar`, depois `DATABASE_URL=postgres:///gx_e2e npm run test:e2e:full` | Duelo de ponta a ponta com dois navegadores e o Rails de verdade, num banco só dele (a porta 3000 precisa estar livre). Sem a chave do Ably, as telas consultam a API a cada 2 s, como quando o tempo real cai. O `e2e:preparar` não apaga partidas: o teste desiste do duelo que sobrou de uma rodada anterior |

## Workflows e scripts

O que cada um faz, quando roda e do que precisa (antes nos comentários deles; ADR 0021):

- **CI** (`ci.yml`): todo push na `main` e todo PR. Testes, lint e segurança do backend, da
  engine, do container e do front, em jobs paralelos: o backend, o duelo de ponta a ponta, o
  container, o front (lint, tipos, unitários, build e orçamento) e o e2e do front em três
  partes (`--shard`). A engine compilada e o Chromium do Playwright ficam no cache do Actions
  pela versão (`.github/actions/engine` e `.github/actions/playwright`): só compila ou baixa
  quando a versão muda. Todo job tem timeout e só lê o código; um push novo cancela a execução
  anterior da mesma branch. Se falhar, o `auto-merge.yml` não mescla.
- **Auto-merge** (`auto-merge.yml`): depois da CI. Mescla o PR que não é rascunho, não tem o
  rótulo `segurar`, vem deste repositório, passou na CI no commit atual e está em dia com a
  `main`. Vale também para todo PR do Dependabot, de qualquer grupo ou versão: a CI é quem segura
  uma atualização que quebra.
  Os PRs entram em fila (`merge-queue.sh`): no fim de cada execução, o auto-merge atualiza o
  mais antigo que está verde e atrás da `main` e roda a CI nele. Vai um por vez, para não repetir
  a CI de todos a cada merge. Antes de um push novo num PR que já ficou verde, dê `git pull`: a
  fila pode ter posto a `main` na branch. O commit de atualização leva `[dependabot skip]`, para o
  Dependabot continuar refazendo a branch quando há conflito.
  Nunca roda o código do PR: só a API do GitHub e o script do Jira da `main`. O
  `actions: write` é para ler as execuções da CI e disparar o *Banco de produção*.
- **Banco de produção** (`banco.yml`): quando a `main` muda o que vai para o banco (o
  auto-merge chama, porque o merge pelo `GITHUB_TOKEN` não dispara o push). Roda as
  migrações, fecha a API de dados do Supabase e grava o catálogo. Usa o pooler em modo
  sessão (porta 5432), que aceita IPv4, como o runner, e a trava de sessão das migrações.
  A `DATABASE_PASSWORD` é colada só no GitHub. Trocou a senha no Supabase? Atualize o
  secret e rode o *Cloud Run* pelo botão, que publica com a senha nova.
- **Jira** (`jira.yml` e `.github/scripts/jira-transition.sh`): branch `gxp-N-...` criada →
  Em andamento (só se estiver em "A fazer"); PR "GXP-N: ..." aberto → Em análise; PR
  mesclado → Concluído. A chave vem só do nome da branch ou do começo do título. Nunca
  reabre card concluído nem tira de "Cancelado", e uma falha do Jira só avisa, sem deixar a
  CI vermelha. Faz o papel da automação do Jira Free (150 passos por mês). Precisa de
  `JIRA_EMAIL` e `JIRA_API_TOKEN`.
- **Uptime** (`uptime.yml`): a cada 4 h e depois de cada publicação no Cloud Run. Confere com curl o site, o `/up`, o `/up/engine`, o `/up/db` (que
  também evita a pausa do Supabase grátis depois de uma semana sem uso) e os cabeçalhos de
  segurança. A falha abre a issue "Site fora do ar" (ou comenta nela), e a volta fecha.
- **Avisos** (`.github/scripts/aviso.sh`): abre, comenta ou fecha a issue de um rótulo. Usam o
  *Uptime* (`uptime`), o *Cloud Run* (`deploy`, que o Uptime da publicação seguinte fecha), o *Banco
  de produção* (`banco`), o *Backup* (`backup`) e os *Robôs da noite* (`robos`). O GitHub não manda
  e-mail da falha de um workflow que o robô chamou: sem a issue, ninguém fica sabendo.
- **Rodapé dos PRs** (`rodape-pr.yml`): tira do corpo de PRs e dos comentários do dono o
  rodapé que as ferramentas acrescentam quando o texto vem pela API. Só roda quando há
  rodapé e edita com o `GITHUB_TOKEN`, que não dispara outros workflows.
- **Backup** (`backup.yml`): todo domingo, às 3h17 de São Paulo (o GitHub costuma rodar umas
  12 h depois, e assim ele termina antes do resumo semanal de segunda). `pg_dump` do schema
  `public`, criptografado com a `BACKUP_PASSPHRASE` (o artefato de repositório público pode
  ser baixado por qualquer um) e guardado por 30 dias; o job `restaurar` testa a restauração
  toda semana num Postgres local. Como restaurar: README, "Backup do banco".
- **Imagens das cartas** (`imagens.yml`): manual, quando o pool ou a engine mudam. Publica no
  Cloudflare Pages as imagens do pool e das fichas, em WebP nos tamanhos p, m e g. Com
  `cartas: novas`, publica as das novas eras no segundo site, `duel-project-imagens`. A imagem
  que já está no ar vem do próprio site; só a nova vem da origem (YGOPRODeck, Yugipedia ou o
  artista do `artistas.yml`), devagar. A ficha que só tem o desenho é montada ali (`ficha.sh`), com o
  nome e o texto do `fichas.yml`. Trocou imagens? Publique antes do merge, pela branch, com as
  antigas ainda na lista: o merge já grava os números novos. Imagem ampliada na origem para o workflow antes de
  publicar (`nitidez.sh`): escolha outra. Precisa de `CLOUDFLARE_API_TOKEN` (só Pages: Edit) e
  `CLOUDFLARE_ACCOUNT_ID`.
- **Teste do Ably** (`ably-check.yml`): manual, depois de colar a `ABLY_API_KEY`. Confere que o
  token só assina o canal do jogador e que o evento chega só nele, também pela biblioteca que o
  navegador usa (4 mensagens do plano). Rode depois de atualizar o `@ably/pubsub-device`.
- **Robôs da noite** (`robos.yml`): de madrugada, 1.000 duelos de robôs com cartas sorteadas de todas
  as épocas, em 4 partes, pela mesma partida que o jogador usa. Trava, resposta recusada ou erro de
  script abre a issue com o rótulo `robos`; a noite seguinte sem erro a fecha. As sementes saem nas
  anotações. Para repetir uma aqui: `DUELOS=1 SEMENTE=N bin/rails test
  test/services/matches/bot_duel_test.rb -i /sorteadas/`, ou o botão, com a semente.
- **Medição da engine** (`engine-benchmark.yml`): manual. Chama o `/up/engine` várias vezes e
  resume a 1ª chamada, o p50, o p95 e o máximo (meta do GXP-3: p95 abaixo de 300 ms).
- **Dependabot** (`dependabot.yml`): PRs toda segunda às 6h (gems, pacotes do front e
  Actions), esperando alguns dias pela versão recém-lançada. Os tipos do Node acompanham o
  Node do projeto (24), o TypeScript 7 espera o typescript-eslint aceitar, e o Babel 8
  espera o React Compiler aceitar (com ele, o compilador falhava em 9 componentes; GXP-194).
  Os submódulos da engine não entram sozinhos: atualizar é sempre um PR à parte, com os
  testes de contrato.
- **Oracle** (`oracle.yml`, `deploy/oracle/` e `docs/ORACLE.md`): manual, na `main`. Grava o
  `.env` na máquina da Oracle a partir dos secrets, baixa o commit, monta as imagens lá e
  espera o `/up`. Em PR que muda o deploy ou o Dockerfile, monta as imagens num runner ARM.
  Precisa de `ORACLE_SSH_KEY`, `SECRET_KEY_BASE` e das variables `ORACLE_HOST` e `APP_HOST`.
- **Cloud Run** (`cloud-run.yml`): depois de cada merge automático (o auto-merge chama) e
  pelo botão, monta as imagens e publica o jogo no Cloud Run em São Paulo. Lê os secrets do
  GitHub na hora: trocou um (Brevo, Ably, Slack, banco)? Rode pelo botão. Detalhes em
  [docs/CLOUD_RUN.md](docs/CLOUD_RUN.md).
- **Endereços curtos** (`endereco-curto.yml`): só pelo botão. Cria no Cloud Run os endereços
  `https://NOME.cloud.run` dos 4 projetos (portfólio em `pedrassolli`, `duel-project`,
  `simples-nacional` e `br-validators`), se ainda não existirem, e confere que respondem. Com a opção
  *antigo*, o `gx-project.cloud.run` passa só a levar ao endereço novo. Os
  endereços `run.app` continuam valendo. Apagar um desses endereços libera o nome para qualquer
  pessoa.
- **Oracle máquina** (`oracle-maquina.yml`): enquanto os secrets `OCI_*` e a chave
  `ORACLE_SSH_PUBLIC_KEY` (variable ou secret) existirem, tenta criar a máquina Ampere grátis em
  São Paulo a cada minuto. Cada rodada dura 5h30 e chama a próxima; o cron de 5 minutos é só
  reserva, porque o GitHub pula muitos agendamentos. Quando consegue, libera as portas 80 e 443, abre uma issue com o IP e se
  desliga. Se a Oracle não responde, confere se a máquina saiu e segue tentando; outro erro que
  não é falta de vaga abre issue com a mensagem da Oracle e desliga o robô.
- **Container** (`backend/Dockerfile`): três etapas (engine, gems e a imagem final só
  com o resultado). O meson vem do PyPI. A imagem apaga o cache e os `.o` das gems (imagem menor publica
  mais rápido), mas não as pastas `ext`, que algumas gems carregam; leva só os
  scripts do pool (`bin/prune-scripts`) e o cache do Bootsnap pronto; o jemalloc entra pelo
  `LD_PRELOAD`. O Ruby acompanha o `.ruby-version` (a CI confere). O `bin/build-engine`
  compila a engine (g++, ninja e meson 1.12 ou mais novo) no `bin/setup`, na CI e no
  container, e liga com ela o `ext/engine/arena.cpp`, que deixa o ensaio do computador voltar a
  mesa atrás, e o `ext/engine/effect_reset.cpp`, que conserta uma queda no fim do turno (ADR 0001, itens 15 e 17).

## Planos gratuitos (não estourar é obrigatório)

- **GitHub Actions:** repositório público, minutos sem limite. Mesmo assim, todo job tem
  `timeout-minutes` e um push novo cancela a execução anterior.
- **Google Cloud Run:** teste de 90 dias com crédito, sem cobrança automática no fim. Uma
  instância fica sempre ligada (`minScale` 1, para o tempo real não esfriar) e sobe até 3.
  As imagens ficam no Artifact Registry (`projetos`, em São Paulo).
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
- **Testes em paralelo**: um processo por núcleo, cada um com o próprio banco (`gx_test_0`,
  `gx_test_1`...), e a cobertura é juntada no fim. O Rails manda a classe do teste de um processo
  para o outro pelo nome, e as dos blocos `describe` não têm nome: o `NamedSpecs` do
  `test_helper.rb` dá um. Teste que grava em arquivo usa um nome só dele. Um teste de mais de um
  minuto segura a fila no fim: divida em partes.
- **CSRF nos testes**: o token fica desligado, como no padrão do Rails, e o teste de CSRF liga
  de novo.
- **Bullet nos testes de API**: uma consulta por item da lista (N+1) ou um `includes` que
  ninguém usa derruba a requisição no teste. Ele só enxerga o N+1 quando a lista tem pelo
  menos dois itens, então teste de rota que lista coisas precisa de dois ou mais. Nos testes
  de serviço ele não roda: o que vale é o teste da rota que usa o serviço.
- **Marcador de pular a CI** (colchetes + `skip ci`) em **qualquer** mensagem de commit pula a
  CI de push e de pull request. Nunca cite o marcador em commits nem no corpo do PR.
- **Merge pelo `GITHUB_TOKEN` não dispara workflows**: por isso o `auto-merge.yml` move o
  card do Jira sozinho. O `workflow_dispatch` é a exceção, e a fila do merge usa isso: ela
  dispara a CI na branch, e o último job da CI chama o auto-merge. No
  PR também aparece uma CI "esperando aprovação", do commit do robô: pode ignorar.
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
- **Segredos** (`SECRET_KEY_BASE`, `DATABASE_PASSWORD`, `ABLY_API_KEY`, tokens) ficam só no GitHub. Nunca no repositório, em issue ou em PR. Sem a `ABLY_API_KEY`, os eventos
  de tempo real ficam na memória (ADR 0002). O *Cloud Run* lê todos na hora de publicar. O `CLOUDFLARE_API_TOKEN` (só Cloudflare Pages: Editar)
  e o `CLOUDFLARE_ACCOUNT_ID` também ficam só no GitHub, para o workflow *Imagens das cartas*.
  Os do Brevo (`BREVO_SMTP_LOGIN`, `BREVO_SMTP_KEY` e `MAIL_FROM`) vão no GitHub. A `BACKUP_PASSPHRASE` fica só no
  GitHub: é a senha que criptografa o backup semanal (veja o README). O `SLACK_WEBHOOK_URL`
  (webhook de entrada do Slack para o #duel-project) fica no GitHub (secret): sem ele,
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
