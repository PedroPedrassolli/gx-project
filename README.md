# Duel Project

Duelos de cartas online, no navegador do computador ou do celular: 1x1 com amigos, em salas
públicas ou com código, ou contra os personagens do anime, que o computador controla. São mais de
8 mil cartas, do primeiro anime até o Arc-V, que se misturam no mesmo deck. As regras (Master
Rule 1, com o Pêndulo nas pontas) e a economia (DP por duelo, pacotes e desafios) seguem um jogo
portátil de 2008, com algumas mudanças. Até 23/12/2026 ele se chamava GX Project.

> **Projeto de fã, sem fins lucrativos.** Yu-Gi-Oh! é marca registrada da Konami. Este
> projeto não tem ligação com a Konami nem é aprovado por ela. Das cartas, usamos só as imagens
> e o verso; não usamos arte, música ou logotipos dos jogos.

**Situação:** no ar em https://duel-project.cloud.run, com todas as fases do escopo
prontas (F0 a F7). O que entra agora são ajustes pedidos depois dos testes com jogadores.

## O que dá para fazer

- **Duelar com amigos:** sala pública ou privada (código de 6 caracteres), em tempo real, com
  tempo por turno, reconexão, revanche com um clique e as opções de banlist e Destiny Draw.
- **Duelar contra os personagens:** 82 personagens do anime em cinco trilhas (DM, GX, 5D's, ZEXAL
  e Arc-V), cada um com o deck dele e numa ordem para liberar. Vencer com um deck de uma época mais
  antiga paga mais. O computador joga pela mesma engine e só vê o que um jogador veria. A primeira
  vitória contra cada um dá a carta-símbolo dele.
- **Montar a coleção:** DP a cada duelo, com cada bônus na tela do resultado, nível, missões
  de hoje e mais de 100 desafios. Cada época tem um deck inicial de presente. A loja vende os
  pacotes por época, com ultra rara garantida em até 20 pacotes do mesmo tipo, e o conversor troca
  cartas repetidas por outras.
- **Montar decks:** catálogo com busca e filtros, em português ou inglês, e Deck Edit com Main,
  Extra e Destiny, validação ao vivo e `.ydk` para importar e exportar. O deck de um personagem
  vencido vira um deck seu, com o aviso do que falta antes de criar, e o deck automático monta um
  em volta da carta que você escolher.
- **Rever duelos:** replays dos últimos 7 dias, turno a turno.
- **Cuidar da conta:** perfil com avatar, histórico de DP e progresso, e os direitos da LGPD
  (baixar os dados e excluir a conta). Dá para instalar o site na tela inicial do celular ou
  do computador.
- **Administrar** (só quem tem o papel): jogadores, valores do jogo, reports de problema e o
  desempenho medido nas visitas.

## Como funciona

```
React (Caddy) ──HTTP /api──▶ Rails 8.1 API (mesmo serviço do Cloud Run) ──FFI──▶ engine de duelo (C++ + Lua)
   │  ▲                                │
   │  └──────── tempo real (Ably) ◀────┤
   │                                   ├──▶ Postgres (Supabase, em São Paulo)
   │                                   └──▶ e-mail (Brevo)
   └──▶ imagens das cartas (Cloudflare Pages)
```

- **Frontend** (`frontend/`): React 19, Vite e TypeScript estrito, com React Compiler e
  TanStack Query.
- **Backend** (`backend/`): Rails 8.1 em modo API, com Ruby 4.0. O servidor é a autoridade do
  duelo: cada jogador só recebe o que pode ver.
- **Engine de duelo:** a `ygopro-core` do Project Ignis, chamada pelo Ruby via FFI, com os
  scripts de carta do mesmo projeto ([ADR 0001](docs/adr/0001-engine.md)). O `/up/engine`
  refaz um duelo inteiro gravado para conferir que ela está no ar.
- **Tempo real:** o Ably avisa os jogadores a cada jogada ([ADR 0002](docs/adr/0002-realtime.md)).
  Se a conexão cair, a tela passa a perguntar ao servidor a cada 2 segundos.
- **Catálogo:** a API em `/api/cards`, `/api/packs` e `/api/banlists` tem cache HTTP
  ([ADR 0007](docs/adr/0007-api-do-catalogo.md)). As imagens ficam num projeto só delas no
  Cloudflare Pages, publicado pelo workflow *Imagens das cartas*.
- **Contas** ([ADR 0008](docs/adr/0008-contas-e-sessao.md)): cadastro a partir dos 13 anos,
  com aceite dos [termos](https://duel-project.cloud.run/termos) e da
  [política de privacidade](https://duel-project.cloud.run/privacidade), e confirmação de
  e-mail.
- **Tudo em planos gratuitos**, sem cartão: Google Cloud Run (em São Paulo), Supabase
  Free, Ably Free, Cloudflare Pages, Brevo Free e GitHub Actions em repositório público (CI e
  backup semanal). Os limites e quanto cada duelo gasta estão no
  [ADR 0004](docs/adr/0004-hospedagem.md).
- **Qualidade:** no backend, 100% das linhas cobertas por testes, Bullet, Brakeman e
  bundler-audit; no front, testes no navegador com acessibilidade (axe), orçamento de tamanho
  na CI e Web Vitals medidos nas visitas ([ADR 0023](docs/adr/0023-web-vitals-em-campo.md)).
- Licença AGPL-3.0: quem usa o site pela rede tem direito ao código ([ADR 0003](docs/adr/0003-agpl.md)).

## Rodar no seu computador

Precisa de Ruby 4.0, Postgres 16, Node 24 e, para compilar a engine, g++, meson e ninja.

```bash
# A engine, os scripts e os dados das cartas são submódulos
git clone --recurse-submodules --shallow-submodules https://github.com/PedroPedrassolli/duel-project

# Backend (porta 3000)
cd backend
bin/setup            # instala as gems, compila a engine e prepara o banco
bin/rails test       # testes, com cobertura mínima de 100%
bin/ci               # os passos do backend na CI: estilo, segurança, testes e seeds

# Frontend (porta 5173; /api e /up vão para o Rails)
cd frontend
npm ci
npm run dev
npm test             # testes unitários
npm run test:e2e     # navegador + acessibilidade (axe)
npm run build && npm run budget   # build de produção e orçamento de tamanho
```

O duelo de ponta a ponta no Rails de verdade, o robô de duelos e os outros comandos estão na
tabela do [CONTRIBUTING.md](CONTRIBUTING.md#comandos).

## Backup do banco

O workflow *Backup do banco* roda todo domingo: faz o `pg_dump` do banco de produção (só o
schema `public`), criptografa com a senha do secret `BACKUP_PASSPHRASE` e guarda como
artefato da Action por 30 dias. Na mesma execução, o job *restaurar* repete o passo a passo
abaixo num Postgres local e confere que o backup volta inteiro. Para restaurar à mão:

```bash
# 1. Baixe o artefato "banco-..." da execução que quiser (aba Actions) e descompacte o zip.
# 2. Abra com a senha do backup (a mesma do secret):
gpg --decrypt --output banco.dump banco.dump.gpg
# 3. Restaure num banco vazio:
createdb gx_restaurado
pg_restore --clean --if-exists --no-owner --dbname=gx_restaurado banco.dump
```

## Documentação

- [Especificação](docs/ESCOPO.md): regras do produto, arquitetura, fases e dados do jogo.
- [Decisões (ADRs)](docs/adr/): engine, tempo real, licença, hospedagem e planos gratuitos,
  economia, dados do jogo, API do catálogo, contas, decks, salas, partidas, abuso,
  personagens, textos em português, front, admin, reports de problema, perfil, instalar na
  tela inicial, infraestrutura, código sem comentários, as convenções de código, o Web Vitals
  em campo, os servidores (Oracle e Cloud Run), as épocas novas e a do DM, como o computador
  joga, o deck automático e a banlist.
- [Segredos](docs/SEGREDOS.md): onde cada um fica, como trocar e o que fazer se vazar.
- [Segurança](SECURITY.md): como avisar de uma falha.

## Contribuir

O fluxo (card no Jira → branch → PR pequeno → CI → merge automático), os comandos e as
armadilhas conhecidas estão no [CONTRIBUTING.md](CONTRIBUTING.md).

## Licença e créditos

[AGPL-3.0](LICENSE). Se você rodar uma versão modificada num servidor, precisa oferecer o
código-fonte a quem usa (o site põe o link na página de
[termos](https://duel-project.cloud.run/termos)).

- Engine: [ygopro-core](https://github.com/edo9300/ygopro-core) (edo9300, AGPL-3.0).
- Scripts das cartas: [CardScripts](https://github.com/ProjectIgnis/CardScripts) (Project Ignis, AGPL-3.0).
- Dados das cartas para a engine: [BabelCDB](https://github.com/ProjectIgnis/BabelCDB) (Project
  Ignis), usado só como submódulo; os dados não ficam neste repositório.
