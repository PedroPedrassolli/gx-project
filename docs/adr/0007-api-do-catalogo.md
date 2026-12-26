# ADR 0007: API do catálogo

- **Data:** 07/11/2026
- **Situação:** aceita (GXP-27). Cache revisto no Cloud Run, sem CDN (GXP-266).

## Contexto

O escopo (5.6) pede a API REST em JSON no prefixo `/api`, com `cards` (busca e filtros),
pacotes e banlists. O ADR 0004 diz que o catálogo não pode ser lido do banco a cada visita:
o Rails guarda na memória e a CDN guarda as respostas. O único cliente é o nosso front, no
mesmo domínio e no mesmo repositório.

## Decisão

1. **Rotas:** `GET /api/cards`, `GET /api/cards/:id`, `GET /api/packs` e `GET /api/banlists`.
   Desde o GXP-230, cada pacote de `/api/packs` traz `card_ids` (as cartas dele), para a
   busca da loja achar o pacote por uma carta sem baixar os detalhes de todas (406 KB com
   gzip). Medido em produção em 14/12/2026: 9.151 cartas nos 48 pacotes (uma carta sai em
   vários), e `/api/packs` foi de 6,4 KB para 49 KB sem compressão, de 1,6 KB para 10,8 KB
   com gzip.
   Sem versão no caminho (`/api/v1`): quando o contrato mudar, o front muda no mesmo PR.
   Sem chave de API e sem CORS: o catálogo é público e o front está no mesmo domínio.
2. **Catálogo na memória:** `Catalog::Snapshot` lê cartas, pacotes e banlists uma vez e guarda
   como hashes. Os filtros rodam em Ruby (umas 3.500 cartas, 2 ms por busca); carregar leva
   uns 250 ms. Desde o GXP-120, só remonta quando o banco muda: no máximo a cada 30 s, uma
   consulta confere o número da última linha da banlist, que toda importação regrava (GXP-399:
   antes ela lia as tabelas de cartas e de pacotes inteiras e era a que mais gastava o banco, com
   58 ms em média e até 1,2 s). Antes do GXP-120, remontava a cada 5 minutos, e o pedido que
   caía na hora esperava mais de 1 s. Monta um por vez (quem chega no meio espera o mesmo), lê só as colunas que a API usa, sem um objeto do Rails por carta
   (umas 3 vezes mais rápido), e aquece ao subir o servidor, em segundo plano
   (`config/puma.rb`).
3. **Filtros (escopo 3.3):** `q` (nome em inglês, em português ou o do jogo, sem acento e
   sem caixa), `card_type`, `property`, `attribute`, `race`, `monster_type`, `level`,
   `atk_min`/`atk_max`, `def_min`/`def_max` (quem tem ATK ou DEF "?" fica de fora da faixa),
   `pack` (cada carta vem com a raridade no pacote), `sort` (`name`, `atk`, `def`, `level`,
   `type`) e `order=desc`. Valor que não existe devolve a lista vazia, sem erro.
4. **Sem paginação:** o catálogo inteiro cabe numa resposta (3.484 cartas, 516 KB, 84 KB
   comprimida). O front pode filtrar e ordenar na própria lista, sem ir à rede a cada letra.
   A lista traz o resumo; o detalhe (`/api/cards/:id`) traz os textos, os pacotes e o link
   da revisão da Yugipedia (crédito da CC BY-SA).
   `/api/cards/details` traz o detalhe de todas as cartas, pelo id, sem o que a lista já
   tem (GXP-121): o front baixa em segundo plano logo depois da lista, e o texto de qualquer
   carta aparece na hora; o detalhe de uma carta sozinha fica como plano B.
   Com as novas eras abertas são 8.408 cartas: os textos passam de 385 KB para 1.082 KB com
   gzip, e por isso saem por época (`?era=arcv`). O front adianta só os de DM e GX (406 KB); os
   das outras épocas chegam quando a primeira carta delas é aberta, e o texto dessa carta vem
   sozinho enquanto isso (GXP-335).
5. **Cache:** `Cache-Control: public, max-age=300` e ETag pela versão dos dados (um resumo
   do conteúdo) junto com os parâmetros. Pedido com `If-None-Match` igual recebe 304.
   No Cloud Run não há CDN na frente (ADR 0025): o cabeçalho chega inteiro ao navegador.
   Por isso nada de `s-maxage` nem de `stale-while-revalidate`: com o segundo, o Safari
   baixa a lista inteira de novo em vez de receber 304 (bug 275248 do WebKit). Na Vercel
   (até 16/12/2026) a CDN guardava a cópia por 1 hora e a velha por 30 dias, e tirava os
   dois do que chegava ao navegador; no Cloud Run uma instância fica sempre ligada, então
   não há servidor frio para esconder. O front guarda a última lista e os textos no
   navegador (Cache Storage, GXP-122): na volta ao site, a tela abre com essa cópia e troca
   pela resposta nova quando ela chega.
6. **Formato:** `{ data, meta }` (`meta.total` e `meta.version`); erro como
   `{ error: { status, message } }`. Campo vazio não vai na resposta. Os valores ficam como
   a Yugipedia escreve (`Monster`, `DARK`, `Fiend`, `ultra_rare`); a tela traduz. O id é o do
   banco, que o importador mantém entre uma carga e outra.

## Consequências

- Uma importação nova aparece em até 30 s no Rails (GXP-120: uma consulta barata confere se
  o banco mudou, e o catálogo só é remontado quando muda) e em até 5 minutos no navegador.
- Cada visitante sem cache baixa a lista inteira (135 KB com gzip em 18/12/2026); depois,
  cada visita confere a versão e recebe 304 sem corpo. O banco é lido de novo só quando o
  catálogo muda. Ao subir, o servidor já monta o catálogo em segundo plano.
- Mudar um filtro ou um campo é mudar o contrato com o front: os dois mudam juntos, com os
  testes de request de cada rota.
