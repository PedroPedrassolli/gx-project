# ADR 0015: front novo, direção Holo

- **Data:** 22/11/2026
- **Situação:** aceita (GXP-126, GXP-127 e GXP-128).

## Contexto

O Pedro pediu para refazer o front antes do social e do acabamento: intuitivo, moderno, bonito
e gostoso de usar, no computador e no celular, sem perder segurança nem velocidade. A auditoria
de 22/11/2026 passou por todas as telas, nos dois tamanhos e com dados de teste:

- **Navegação.** No celular, a marca, a conta, o menu e o aviso do duelo ocupavam um quinto da
  tela antes do conteúdo. "Sair" ficava no menu principal; Personagens e Desafios, fora dele.
- **Início.** Seis atalhos grandes e iguais, dois ou três por tela; nada dizia o que fazer agora
  (voltar ao duelo, o próximo personagem, o pacote novo).
- **Títulos.** Todo título de página tinha uns 60 px e muito espaço em volta: no celular, o
  conteúdo começava perto da metade da tela. Nome de carta em versaletes quebrava em três linhas.
- **Cartas.** A imagem, o que o jogo tem de mais bonito, aparecia pequena: o catálogo e o baú
  mostram uma miniatura e muito texto; no celular, uma carta por linha.
- **Deck Edit.** O deck é uma lista de 40 linhas de texto (uns 3.600 px); no celular, o baú
  fica embaixo dela. Não dá para ver o deck de uma vez.
- **Loja.** Os pacotes são cartões só de texto, todos iguais; o progresso para liberar aparece
  como porcentagem no meio da frase.
- **Mesa de duelo.** No computador, a mesa é uma coluna estreita no meio (zonas de 60 px e
  cartas ilegíveis), com o painel da carta vazio quase sempre. Os PV são pequenos, e as fases
  são seis pílulas de 22 px no meio do campo, disputando lugar com os botões.

A pesquisa seguiu as heurísticas de Nielsen, as Leis de UX (Fitts, Hick e Jakob), a WCAG 2.2
e os jogos de Yu-Gi-Oh! que os jogadores já conhecem: Master Duel (a mesa vista de cima, o
detalhe da carta à esquerda, o histórico que abre e fecha), Duel Links (retrato no celular, mão
grande, campo simples) e os Tag Force.

## Decisão

1. **Direção Holo**, escolhida pelo Pedro entre três (Academia, clara; Holo, escura; Arena,
   azul): a interface fica quieta e as cartas brilham. O efeito holográfico só aparece no que é
   raro ou importante: a carta rara, o botão principal e os seus PV.
2. **Tokens** em `styles.css`: fundo `#0A0D16`, superfícies `#141A29` e `#1C2337`, texto
   `#EEF1F8`, texto secundário `#97A0BA`, destaque ciano `#9EE6FF` e o gradiente holográfico
   (`#6BE7FF`, `#A98BFF`, `#FF8AD6` e `#FFD27A`). Títulos, números e botões em Oxanium; texto em
   Hanken Grotesk (as duas OFL, servidas por nós pelo Fontsource). Cantos de 12 a 14 px.
3. **Navegação.** No celular e no tablet (até 64rem), abas embaixo, perto do polegar: Início,
   Jogar, Decks, Coleção e Loja (sem conta: Início, Cartas, Entrar e Criar conta). No
   computador, os mesmos itens no topo. O saldo de DP e o nível ficam no topo; "Sair" foi para a
   página da conta. "Jogar" junta os personagens e as salas; a coleção inclui o catálogo.
4. **Cada tela, um PR**, nesta ordem: início (a próxima ação primeiro), coleção e catálogo (grade
   de cartas, filtros numa gaveta), Deck Edit (o deck em grade de cartas), loja (capas e a
   abertura carta a carta), jogar (personagens e salas), mesa de duelo (zonas maiores, PV
   grandes, a carta escolhida à esquerda e as fases numa coluna no computador) e o resto.
5. **Movimento com propósito:** de 150 a 250 ms nas respostas ao toque, o brilho só nas raras e
   nada que se mexa sozinho com "reduzir movimento" ligado.
6. **WCAG 2.2 AA:** alvo de toque de 44 px nos botões principais (24 px no mínimo), foco visível
   e nunca escondido pela barra de abas, alternativa a arrastar e contraste de 4,5:1 no texto.
7. **Segurança e desempenho como antes:** a CSP continua sem estilo inline no HTML (valor
   dinâmico entra por variável CSS, pelo CSSOM), nenhuma biblioteca de interface nova, as
   imagens continuam no Cloudflare Pages e o desenho continua nosso: nada de logo, verso de
   carta ou tela oficial. Desde o GXP-158: a CSP também exige Trusted Types
   (`require-trusted-types-for 'script'; trusted-types 'none'`: o app não escreve HTML nem
   script por texto em lugar nenhum), as fontes não viram `data:` no build (a CSP barrava um
   pedaço da fonte), o `vite preview` dos testes serve as páginas com os cabeçalhos do
   `vercel.json` e o `layout.spec` recusa qualquer violação da CSP em toda tela; a API responde
   com os mesmos cabeçalhos de segurança (CSP `default-src 'none'`); link para fora passa pelo
   `ExternalLink` (só `https://`, outra aba, `noopener noreferrer`); entrar volta para a tela de
   onde veio só pelo estado da navegação (nada de endereço de volta no link, que abriria
   redirecionamento para fora); sair da conta e apagá-la tiram do cache o que não é catálogo e
   do navegador o rascunho do report, o deck dos personagens e as preferências do duelo (fica o
   idioma das cartas); e o código do admin não entra no que o jogador baixa (o ESLint recusa
   importar de `src/admin` fora dele).

## Consequências

- Enquanto uma área não é refeita, ela já usa as cores e as fontes novas, mas mantém o desenho
  antigo.
- Os testes de ponta a ponta mudam junto com cada tela; o de layout confere também 1024 px, a
  largura em que o menu passa para o topo.
- No Deck Edit (GXP-132), o detalhe da carta abre por cima em qualquer largura, com "Pôr no
  deck", "Tirar uma cópia" e o Destiny no rodapé, que fica à vista: dá para ler a carta e
  decidir sem fechar. No celular, Deck e Baú viram abas e a barra com o Salvar fica presa no
  topo; no computador, o baú é uma coluna parada ao lado do deck.
- A abertura de pacote (GXP-138) é um `<dialog>` em tela cheia: a carta mais rara vai para o
  meio, grande e com brilho (o reflexo holográfico só nas super e ultra raras, duas passadas e
  nada com "reduzir movimento"); as outras ficam viradas para tocar. O verso das cartas é
  desenho nosso. O resultado do conversor usa o mesmo destaque.
- Jogar (GXP-134) junta o próximo personagem (o mesmo destaque do Início) e as três primeiras
  salas abertas; os personagens viram uma escada com a carta do prêmio; a sala aberta e o
  lugar na sala de espera mostram o avatar que cada um escolheu no perfil (GXP-207), com o anel
  holográfico de quem está pronto.
- **Computador (GXP-213 e GXP-216, 06/12/2026):** telas de lista e grade usam a largura do
  computador (Jogar, Decks, Replays, Perfil e Desafios até 64rem; Conversor até 72rem). Perfil
  e Desafios são blocos com o fundo e a borda do tema, alinhados em grade, sem coluna solta:
  no perfil, o cabeçalho, os Duelos (as 5 contagens numa linha), Progresso e Extrato lado a
  lado com a mesma altura e a Conta em três partes; nos desafios, as missões ocupam a linha
  toda e a lista fica num bloco com o progresso e o filtro, em duas colunas. Salas abertas lado
  a lado e o "Ver replay" na mesma linha do duelo. Texto corrido continua com no máximo ~44rem.
  O início não mostra mais o andamento das fases (pedido do Pedro).
- Na mesa (GXP-135), os seus PV ficam grandes e com brilho e a sua mão, maior que a do outro.
  No computador, a mesa usa a largura toda da tela e a faixa das fases (com os botões da vez e
  a corrente) vai para a coluna da direita, acima do histórico; no celular, continua no meio
  da mesa. O replay segue o mesmo desenho e, no celular, rola a página em vez de apertar a mesa
  numa altura fixa. A vitória aparece em dourado no resultado.
- No acabamento (GXP-136), os formulários de conta ganharam o cartão com o fio holográfico e a
  Minha conta, o topo com a inicial, o nível e o saldo. Duas classes com o mesmo nome em telas
  diferentes quebraram páginas sem nenhum teste vermelho (a mesa do duelo e a lista por pacote
  da coleção); por isso o `styles.test.ts` recusa o mesmo seletor em duas regras do
  `styles.css`, e o verificador de layout recusa `<dialog>` fechado aparecendo. Lighthouse no
  celular (sem a API): acessibilidade e SEO 100.
- As fontes antigas (Spectral) saíram; as novas são variáveis, um arquivo para todos os pesos
  (uns 50 KB no total, contra uns 60 KB de antes).
- No acabamento da F7 (GXP-160 e GXP-161): todo teste de tela passa pelo mesmo
  `expectAccessible` (axe com as regras da WCAG 2.2 AA) e o Lighthouse de acessibilidade dá 100
  no início, conta, perfil e admin; senha com "Mostrar senha", foco no primeiro campo com erro e
  erro de carga com "Tentar de novo". As páginas passaram para o roteador de dados do React
  Router (`createBrowserRouter`), sem mudar as rotas, para o Deck Edit perguntar antes de sair
  com mudança sem salvar (`useBlocker`, e o aviso do navegador ao fechar a aba). Catálogo e
  coleção guardam os filtros, o pacote, "Todas" e a carta aberta no endereço
  (`?busca=mago&ordem=atk&sentido=desc&carta=1`): recarregar, voltar e mandar o link mantêm a
  lista. O endereço muda num efeito depois da lista nova, com `history.replaceState` e o
  estado do roteador preservado, para a tecla responder antes (INP medido com a CPU 4x mais
  lenta, num celular de 390 px: mediana de 56 a 64 ms digitando, contra 72 a 88 ms antes, e
  "Mostrar mais" em 32 a 40 ms). As 6 primeiras cartas da grade vêm com `fetchpriority="high"` e
  sem `lazy`; o resto, só perto da tela. O Deck Edit ganhou "Desfazer" para a última cópia
  tirada e o filtro de banlist entrou na gaveta.
- Na mesa (GXP-163): com o celular deitado (até 30rem de altura), a barra do topo some durante
  o duelo e a mesa fica à esquerda, com a barra do duelo, a faixa das fases e o histórico numa
  coluna à direita, como no computador. Em tela baixa a zona pode descer a 24 px
  (`--zone-min`), e a mesa cabe sem rolar de 360×640 a 1920×1080, deitada e com a barra do
  Safari aberta; as margens respeitam o recorte da câmera (`env(safe-area-inset-*)`). Consulta
  da mesa que falha não troca mais a mesa por "Não achamos este duelo" (só o 404 diz isso): a
  mesa fica e a barra avisa "Sem conexão com a mesa" até a consulta seguinte dar certo. Toque
  duplo manda uma resposta só, a pergunta sobre uma carta (efeito, posição) já abre com o
  texto dela, a carta sem imagem mostra o nome em vez de parecer virada para baixo, e o
  replay ganhou velocidade.
- Desempenho em campo (GXP-183, ADR 0023): cada visita manda o LCP, o INP, o CLS, o FCP e o
  TTFB num `sendBeacon` só, e o admin mostra o percentil 75 por tela.
- Desempenho (GXP-164): o que chega depois não empurra o que já está na tela. A moldura
  espera a sessão (até 1 s) para desenhar a página junto com os avisos de e-mail, duelo e
  sala, e cada página com dados espera os primeiros antes de desenhar as partes de baixo
  (CLS de 0,41 para 0,01 no perfil e de 0,35 para 0 na loja, com rede e CPU de celular).
  O catálogo começa a vir junto com o código das telas de cartas, a cópia guardada só é lida
  por quem usa o catálogo, os textos das cartas vêm com prioridade baixa e só onde o detalhe
  abre, a loja tira a capa da lista dos pacotes (`cover_image`) em vez do catálogo inteiro, e
  Personagens pré-carrega a mesa só depois de mostrar a lista. A conexão com o site das
  imagens abre no `index.html`. O React Compiler 1.0 entrou no build (Babel pelo
  `reactCompilerPreset`): sem ganho medido nos toques, mas tira os `useMemo` e `useCallback`
  à mão do caminho (GXP-166), por 5 KB a mais no JS inicial. A CI segura o tamanho
  (`npm run budget`: até 140 KB de JS na primeira tela, 18 KB de CSS e 40 KB no maior pedaço
  carregado depois, em gzip), o CLS de cada página com conta e nenhuma tarefa longa acima de
  200 ms digitando e paginando 3.500 cartas.
- **React 19 no código (GXP-194):** o título da aba é o `<title>` do React 19, tirado da
  tabela de rotas (`handle.title` no `main.tsx`); o Layout desenha o título e, depois de
  navegar, leva o foco para o `h1` da página nova. O React Compiler cobre todos os
  componentes e hooks, e o build falha se um deles não compilar (`panicThreshold:
  "all_errors"`): foi assim que apareceu que o Babel 8 deixava 9 componentes de fora, e o
  Babel ficou no 7 até o compilador aceitar o 8. Os `useMemo` à mão saíram, menos nos três
  filtros das 3.500 cartas (catálogo, coleção e baú do deck): medido, o compilador junta o
  filtro com o resto da tela e o refazia a cada tecla (+8 a 16 ms por toque com a CPU de
  celular). Os formulários continuam com `onSubmit` e mutações do TanStack Query, e não com
  o `useActionState`: o `action` do formulário apaga os campos depois de cada envio, e o
  e-mail sumiria num login com senha errada.

## Cuidados no código

O código do front não tem comentários (ADR 0021). O que não cabe num nome fica aqui.

- **O que copia o backend** (mudou lá, muda aqui; quem vale é o backend): a validação do
  Deck Edit (`decks/deck.ts`, com as regras e as mensagens do `Decks::Validator`) e o limite
  de decks (`Deck::LIMIT_PER_USER`); os tempos da sala (`rooms/times.ts`, `Matches::Clock`);
  o pedra, papel e tesoura de quem começa (`rooms/opening.ts`, `Rooms::Opening`); as frases
  da mesa (`duel/emotes.ts`, `MatchPlayer::EMOTES`); as listas da pergunta que apontam cartas
  (`duel/actionable.ts`, `Duel::View::PROMPT_LISTS`); e a tabela do que guardamos de cada
  jogador nos textos legais (`legal/LegalPages.tsx`, `Accounts::DataExport`).
- **O que copia a engine:** as regras da escolha de cartas (`duel/choices.ts`, do
  `playerop.cpp`), para o "Confirmar" só liberar o que a engine aceita: o `sum` de cada carta
  traz o valor normal nos 16 bits de baixo e o outro valor que ela pode ter nos de cima, e um
  monstro pode valer dois tributos (`release_param`). Na escolha de zona (`select_disfield`),
  bit ligado é zona que não vale: monstros nos bits 0 a 4, magias e armadilhas de 8 a 12, a
  zona de campo no 13 e o outro lado 16 bits acima. Os bits de tipo e de atributo são os
  `RACE_*` e `ATTRIBUTE_*` do `constant.lua`; no pedra, papel e tesoura, 1 é tesoura, 2 é
  pedra e 3 é papel. Os textos das perguntas vêm do `strings.conf` (`duel/hints.ts`):
  descrição abaixo de 2^20 é texto do jogo, e o `%ls` vira o nome da carta.
- **Rede:** todo pedido que muda algo leva o token CSRF; com 403 (página velha), o cliente
  busca um token novo e tenta mais uma vez. O pedido desiste depois de 30 s (`TIMEOUT_MS`),
  com folga para o Rails acordar na Vercel (uns 5 s) e mandar um e-mail. A compra e a
  conversão mandam uma chave: o mesmo pedido repetido (clique duplo, rede que cai) vale uma
  vez só. A imagem que falha tenta de novo com `?tentativa=N` no endereço, para o navegador
  não reaproveitar o erro, e o verso da carta fica no lugar enquanto isso. O tempo real fecha
  a conexão quando a aba fica escondida (o plano grátis do Ably tem 200 conexões ao mesmo
  tempo) e, sem ele, a tela consulta a API. Na mesa, é a consulta com o prazo vencido que
  encerra a partida no servidor.
- **Leitor de tela:** o relógio do duelo fica fora da região `role="status"`, senão seria
  lido a cada segundo; a vez e o resultado saem pela mesma região, que já estava na página (o
  leitor só lê o que muda numa região que já existia). "Desistir" abre com "Continuar
  jogando" em primeiro, que é o botão que o `<dialog>` foca: um Enter sem querer não encerra o
  duelo.
- **Desempenho:** a busca usa os nomes sem acento, feitos uma vez por carga, e a ordem em
  português usa um `Intl.Collator` só (o `localeCompare` com a língua monta outro a cada
  comparação, e ordenar as 3.500 cartas ficava lento no celular). O relatório de problemas
  (`report/`) vai na primeira tela, e tudo o que ele importa vai junto: ele lê as escolhas do
  duelo em `motionSetting.ts` e `chainSetting.ts`, e não no código da mesa, e o `sentence` mora
  no `format.ts`, não no `TextField` (GXP-200: a primeira tela voltou a 127,0 KB, contra 127,1
  KB antes do GXP-166 e 127,9 KB depois do React Compiler em todos os componentes).
- **Privacidade:** "Esqueci a senha" responde igual com ou sem conta, como a API, e a data de
  nascimento do cadastro só serve para a faixa de idade.
- **Textos legais:** mudou o texto, muda a data da versão (`LEGAL_VERSION`) e avisa no site,
  como os próprios textos prometem. O link do código-fonte que a AGPL pede fica na página da
  licença, e não no rodapé (pedido do Pedro).
