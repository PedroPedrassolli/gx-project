# ADR 0021: código sem comentários

- **Data:** 05/12/2026
- **Situação:** aceita (GXP-165; decisão do Pedro em 28/11/2026).

## Contexto

O backend tinha 1.818 comentários no Ruby, fora os dos workflows, do YAML de configuração e
dos scripts. O front tinha 645 no TypeScript do app, 171 no CSS e 140 nos testes e nas
configurações. Muitos repetiam o que o código já dizia, e alguns ficaram para trás quando o
código mudou. O Pedro decidiu que o código fica sem comentários: o porquê de cada coisa vai
para nomes claros, para o PR e para as ADRs.

## Decisão

1. **Sem comentários** em Ruby, no YAML de configuração, nos workflows, nos scripts e no front
   (TypeScript, CSS e HTML, testes inclusive).
2. **Ficam só:**
   - os avisos de licença e de atribuição (Yugipedia, CC BY-SA; ADR 0003 e 0006);
   - a versão ao lado da Action fixada pelo SHA (`uses: ...@<sha> # v4.2.2`): é por ela que
     quem revisa e o Dependabot sabem que versão está ali;
   - o que o Ruby e as ferramentas leem: `#!`, `frozen_string_literal`, `encoding`,
     `rubocop:disable`, `shellcheck disable` e `zizmor: ignore`; no front, o que o ESLint e o
     TypeScript leem (`eslint-disable`, `@ts-expect-error`).
3. **Onde mora o porquê:**
   - **nome:** constante, método ou variável com o nome do que é (`DARK_HOLE`,
     `weak_tribute?`); o que se lê e se ignora ganha um nome com `_` na frente
     (`_trigger = reader.bytes(6)`);
   - **teste:** o comportamento esperado, com o caso que importa;
   - **ADR:** a decisão e os cuidados que não cabem num nome, como os do código da engine
     (ADR 0001, "Cuidados no código"), os do front (ADR 0015, "Cuidados no código") e as
     regras do computador (ADR 0013);
   - **PR e card do Jira:** o motivo de cada mudança. Os GXP-N que os comentários citavam
     continuam no Jira.

## Consequências

- Menos texto para manter em dia, e nenhum comentário contando o que o código já não faz.
- O código de baixo nível (os bytes da engine) fica mais seco: quem mexe nele lê a ADR 0001 e
  os testes ao lado.
- O `catch` que só ignora o erro não tem mais o comentário que o ESLint pedia num bloco vazio:
  devolve com `return` ou usa o helper que já trata a falha (`readPreference`,
  `savePreference`).
- A regra vale para código novo, e o `CONTRIBUTING.md` diz o mesmo.
