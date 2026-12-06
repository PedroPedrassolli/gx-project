# ADR 0023: Web Vitals em campo

- **Data:** 06/12/2026
- **Situação:** aceita (GXP-183).

## Contexto

O GXP-164 mediu o desempenho no laboratório (Lighthouse móvel e Playwright com rede e CPU de
celular) e pôs orçamentos na CI, mas o laboratório não diz como o site anda no celular de quem
joga. As metas são as do Web Vitals no percentil 75: LCP até 2,5 s, INP até 200 ms e CLS até
0,1. O Speed Insights da Vercel tem cota pequena no plano grátis, e o que precisamos cabe no
Rails e no banco que já temos, sem serviço novo.

## Decisão

1. **O front mede com a biblioteca `web-vitals`** (Apache 2.0): LCP, INP, CLS, FCP e TTFB de
   cada visita. O `vitals.ts` e a biblioteca vêm num pedaço carregado depois da primeira tela.
2. **Um pedido só por visita**, com `navigator.sendBeacon`, quando a aba fica escondida pela
   primeira vez (sair da página, trocar de aba, fechar o app). Se o pedido falhar, ninguém
   percebe: a página não espera nem tenta de novo.
3. **Nada do jogador:** vão a tela de entrada pelo caminho da rota, sem ids (`/duelo/:id`, não
   `/duelo/5`), e o tipo de aparelho (`mobile` com toque, `desktop` sem). Sem conta, sem cookie
   de sessão (o `POST /api/vitals` não lê nem escreve sessão e dispensa o token CSRF, que o
   `sendBeacon` não manda; o teste de origem continua) e sem IP guardado. Navegador de teste
   automático (`navigator.webdriver`) não manda nada.
4. **A tela é a da entrada no site:** o site é de uma página só, e o LCP, o FCP e o TTFB são da
   primeira carga. O INP e o CLS somam a visita inteira e ficam na mesma tela.
5. **Uma linha por visita em `web_vitals`** (tela, aparelho, uma coluna por medida, em ms
   inteiros e o CLS em fração), com `check` no banco para aparelho, tamanho da tela e faixa de
   cada medida (até 60 s; CLS até 10).
6. **Limite por IP:** 20 visitas a cada 10 minutos (Rack::Attack), como os outros contadores.
7. **Guardadas por 28 dias:** cada visita nova apaga até 500 linhas mais velhas que isso
   (`WebVitals::Cleanup`), como a limpeza dos reports, sem tarefa agendada.
8. **O admin mostra o percentil 75** de cada medida por tela (`percentile_cont(0.75)` no
   Postgres), com quantas medidas, nos últimos 7 ou 28 dias e por aparelho
   (`/api/admin/vitals` e a página *Desempenho*). Cada valor vem com a nota das metas: bom,
   precisa melhorar ou ruim.

## Consequências

- A política de privacidade ganhou a seção "Desempenho" (versão de 06/12/2026).
- Uma visita ocupa uma linha pequena: com o uso de hoje, 28 dias ficam longe dos 500 MB do
  Supabase.
- A tela de uma navegação feita dentro do site (sem recarregar) não tem medida própria de
  LCP: o `web-vitals` mede a primeira carga.
