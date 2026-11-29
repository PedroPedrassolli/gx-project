# ADR 0019: instalar na tela inicial

- **Data:** 29/11/2026
- **Situação:** aceita (GXP-173).

## Contexto

O Pedro pediu em 28/11 o GX Project na tela inicial do celular e do computador. O Chrome não
exige mais service worker para instalar pelo menu (desde a versão 108 no celular e 112 no
computador), o Safari põe qualquer página na Tela de Início e o Lighthouse tirou a categoria
PWA. Um service worker com cache prenderia uma versão velha no celular de quem não recarrega.

## Decisão

1. **Manifesto** (`public/manifest.webmanifest`): nome e nome curto "GX Project", `id`,
   `start_url` e `scope` na raiz, `display` standalone e as duas cores no fundo do tema
   (#0a0d16, o mesmo da `meta theme-color`). Ícones de 192 e 512 px (`any`, de cantos
   arredondados), um de 512 `maskable` (as cartas dentro do círculo seguro) e o
   `apple-touch-icon` de 180 px, sem transparência. O desenho é a marca do site, as três
   cartas em leque nas cores dos dormitórios (ADR 0015); os PNGs saem do `scripts/icones.ts`,
   que desenha o SVG no Chromium do Playwright.
2. **Sem service worker.** Sem rede, as telas continuam com o aviso delas, o TanStack Query
   tenta de novo quando a conexão volta e a tela de erro tem o "Recarregar".
3. **Botão "Instalar o app"**, discreto, no início de quem tem conta e no perfil. Aparece só
   quando o navegador manda o `beforeinstallprompt`, guardado desde o carregamento
   (`src/install/install.ts`; o aviso automático do Chrome fica segurado), e some depois de
   usado ou com o app instalado. No iPhone e no iPad (inclusive o iPad que se apresenta como
   Mac), uma instrução curta: Compartilhar e Adicionar à Tela de Início. Aberto como app
   (`display-mode: standalone` ou `navigator.standalone`), nada aparece, e o report diz que
   está instalado.
4. **Modo instalado:** `viewport-fit=cover`, com as áreas seguras (`env(safe-area-inset-*)`)
   na barra do topo, nas laterais, na barra de abas e na altura da mesa do duelo. No iPhone,
   a barra de status é preta (`apple-mobile-web-app-status-bar-style`) e não cobre a página. Os
   créditos do rodapé abrem no navegador (`target="_blank"`), e a navegação fica na barra do
   topo e nas abas, porque o app no iPhone não tem o voltar do navegador.
5. **Vercel:** o manifesto com `application/manifest+json` e cache de uma hora; os ícones em
   `/icones/` com cache de um ano, então trocar um ícone pede um nome novo.

## Consequências

- Testes: `e2e/install.spec.ts` (manifesto e ícones, o botão com o pedido simulado, a
  instrução do iPhone e o modo instalado simulado) e, no `layout.spec`, as áreas seguras
  emuladas pelo Chromium (notch e barra de gesto, com o celular em pé e deitado).
- Página sem rede e notificações ficam para quando houver motivo para um service worker; aí
  entra também a estratégia de atualização.
