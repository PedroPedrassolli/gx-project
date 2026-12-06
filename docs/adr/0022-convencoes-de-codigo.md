# ADR 0022: convenções de código

- **Data:** 06/12/2026
- **Situação:** aceita (GXP-203).

## Contexto

As regras de escrita do código estavam espalhadas: parte no `CONTRIBUTING.md`, parte nas
ADRs (0001, 0005, 0014, 0015 e 0021) e parte só no costume dos PRs. Quem chega precisava ler
tudo para saber, por exemplo, onde mora uma regra de negócio ou como se escreve um teste.
Esta ADR junta o que vale para o código inteiro. O fluxo de trabalho (card, branch, PR, CI)
continua no `CONTRIBUTING.md`.

## Decisão

1. **Idioma.** O código fica em inglês: classes, métodos, variáveis, arquivos de código,
   rotas da API, tabelas e colunas. O que o jogador lê fica em português do Brasil: telas,
   endereços das páginas (`/loja`, `/duelo/5`), mensagens de erro da API e e-mails (ADR
   0014). Docs, cards, commits, PRs e a frase de cada teste também. Tasks do Rake e
   workflows têm nome em português porque são comandos para gente (`dados:jogo`,
   `banco:fechar_api`, *Banco de produção*).
2. **Sem comentários** (ADR 0021): o porquê vai para nomes, testes, ADRs e o PR.
3. **Backend** (Rails 8.1, Ruby 4.0):
   - controllers em `Api::`, finos e REST: recebem, chamam um serviço e respondem. Sucesso
     sai como `{ data, meta }`; erro sai como `{ error: { status, message, fields } }`, pelo
     `render_error` do `Api::BaseController`, com a frase em português pronta para a tela;
   - regra de negócio em objetos Ruby simples em `app/services/<área>/` (`Economy::Ledger`,
     `Shop::Purchase`, `Rooms::Departure`), um por arquivo, chamados por `.call` ou por
     métodos de classe. O model guarda validações, associações e escopos;
   - o que mexe em DP, cartas ou na vez do duelo roda numa transação, trava a linha com
     `SELECT … FOR UPDATE` e tem chave de idempotência quando o mesmo pedido pode chegar
     duas vezes (ADR 0005);
   - a regra importante também fica no banco: `null: false`, índice único e `check`
     (`tabela_coluna_check`);
   - dados do jogo em YAML versionado (`db/seeds/jogo`); valores que o admin muda, em
     `game_settings`;
   - RuboCop (Rails Omakase), Brakeman e bundler-audit na CI. Método com Flog acima de 40 é
     sinal para dividir (GXP-165).
4. **Front** (React 19, TypeScript, Vite):
   - pastas por área (`src/duel`, `src/shop`, `src/account`…). Cada área tem um `api.ts` com
     as consultas e os tipos da API dela, e cada tipo é definido uma vez só;
   - um componente exportado por arquivo, em `PascalCase.tsx`; hook começa com `use` e fica
     num `.ts` quando não desenha nada (`duel/useDuel.ts`);
   - TypeScript estrito (`strict`, `noUncheckedIndexedAccess`), sem `any`;
   - React Compiler em todos os componentes (o build falha se algum não compilar): sem
     `useMemo` e `useCallback` à mão, fora os três filtros das 3.500 cartas (ADR 0015);
   - chaves do TanStack Query em `src/queryKeys.ts`; escolha guardada no navegador por
     `usePreference`, `readPreference` e `savePreference`;
   - CSS num `styles.css` só, com cores e medidas em variáveis; nome de classe é global e não
     se repete (o `styles.test.ts` confere);
   - o que a primeira tela importa vai para o bundle inicial: hook e helper da mesa ficam em
     arquivos da mesa (ADR 0015, "Cuidados no código");
   - HTML nativo primeiro (`<dialog>`, `<button>`, rótulos nos campos), foco visível e as
     regras da WCAG 2.2 AA.
5. **Testes:**
   - backend: Minitest com `describe` e `it`, a frase em português dizendo o comportamento
     (`it "pede login"`), um arquivo por classe em `test/`, como em `app/`. Os registros
     nascem no próprio teste ou nos ajudantes de `test/support` (sem fixtures de model), e a
     cobertura de linhas fica em 100%;
   - front: regra pura com teste de unidade ao lado (`cards.ts` e `cards.test.ts`, no
     `node --test`); tela com Playwright e axe em `e2e/`, a API falsa pelos ajudantes do
     `e2e/support.ts` (`mockSession`, `mockCatalog`, `apiError`, `withoutRealtime`,
     `mockApiDown`) e o `expectAccessible` em toda tela. Um caso por teste: um laço gera
     testes, não passos de um teste só. O `e2e-full` joga contra o Rails de verdade;
   - teste novo falha sem a correção que acompanha. Teste instável se corrige na hora: não
     se repete até passar.
6. **Dependências** só com motivo, e no plano gratuito. Versões fixadas nos locks
   (`Gemfile.lock`, `package-lock.json`) e as Actions por SHA; o Dependabot propõe, e cada PR
   dele é revisado antes de entrar.

## Consequências

- Uma página só para ler antes do primeiro PR, junto do `CONTRIBUTING.md`.
- Quem foge da convenção escreve o motivo no PR ou numa ADR.
- O que as ferramentas já conferem (RuboCop, ESLint, Prettier, TypeScript, React Compiler,
  `styles.test.ts`, cobertura e axe) não depende de ninguém lembrar.
