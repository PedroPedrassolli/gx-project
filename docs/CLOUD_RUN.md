# Cloud Run

O jogo roda no Cloud Run em São Paulo, dentro do teste grátis de 90 dias do Google Cloud (até
18/03/2027). O teste não cobra nada enquanto ninguém faz o upgrade da conta. Quando acaba, o
serviço para sozinho. Até lá, o robô do *Oracle máquina* segue tentando a máquina grátis da Oracle
([ORACLE.md](ORACLE.md)), que fica de vez quando sair. A decisão está no
[ADR 0025](adr/0025-cloud-run.md).

## Como funciona

- O workflow **Cloud Run** (`cloud-run.yml`) roda a cada push na `main`, pelo botão e
  depois de cada merge automático (o *Auto-merge* chama ele, porque o merge feito pelo robô não
  dispara o push). Ele monta
  a imagem do Rails (`backend/Dockerfile`) e a do Caddy com o front
  (`deploy/oracle/web.Dockerfile`), manda as duas para o Artifact Registry e publica o serviço
  `duel-project` descrito em `deploy/cloudrun/servico.json`.
- As duas imagens rodam juntas no mesmo serviço: o Caddy atende na porta 8080 e repassa
  `/api` e `/up` para o Rails em `localhost:3000`. O Caddy só sobe depois do `/up` do Rails.
- Fica sempre uma instância ligada, para o jogo não demorar a acordar. Até 3 nos picos.
- O build do front gera uma cópia em brotli e outra em gzip de cada arquivo de texto, e o Caddy
  manda a que o navegador aceita (`precompressed` no `Caddyfile`). A página
  vai com `Cache-Control: no-cache`: o navegador sempre confere se há versão nova, senão uma página
  guardada de antes do deploy pediria scripts de `/assets/` que já não existem. Os arquivos de
  `/assets/` têm hash no nome e ficam guardados por um ano; o que não existe mais responde 404, sem
  ficar guardado. Quem estava com o jogo aberto na hora da publicação e abre uma tela nova recebe
  esse 404, e o site recarrega uma vez, já na versão nova (`frontend/src/lazyPage.ts`).
- A CI monta a imagem do site em todo PR e confere a compressão e o cache (job *Site*). O
  workflow confere de novo em produção depois de publicar.
- O GitHub entra no Google Cloud sem chave guardada (Workload Identity Federation), só pelos
  repositórios do Pedro. O projeto, o provedor e a conta de serviço ficam no topo do workflow;
  nenhum deles é segredo.
- Os segredos são os mesmos do GitHub que a Oracle usa. Sem o secret `SECRET_KEY_BASE`, o
  workflow reaproveita o que já está no serviço, ou gera um na primeira vez.
- O endereço é `https://duel-project.cloud.run`; o longo,
  `https://duel-project-<número do projeto>.southamerica-east1.run.app`, também vale e é o que o
  workflow confere logo depois de publicar.

## Endereço antigo

Até 23/12/2026 o jogo ficava em `https://gx-project.cloud.run`. O serviço antigo continua de pé só
para levar cada página ao endereço novo, com o caminho e o que vem depois do `?`, porque há links em
e-mails já mandados. É um Caddy sozinho (`deploy/cloudrun/endereco-antigo.json`), sem instância
sempre ligada: parado, não gasta o crédito. Quem publica é o workflow *Endereços curtos*, com a opção
*antigo*. O *Uptime* confere que ele leva ao lugar certo.

## Crédito do teste

O teste vale US$ 300 até 18/03/2027 e é dividido pelos 4 projetos, que ficam no mesmo projeto do
Google Cloud, cada um com uma instância sempre ligada. A conta, com os preços de 18/12/2026
(cobrança por requisição; a instância parada paga US$ 0,0000025 por vCPU-segundo e por
GiB-segundo nas regiões mais baratas):

| Serviço | vCPU | Memória |
| --- | --- | --- |
| `duel-project` (Caddy + Rails) | 2 | 1,5 GiB |
| portfólio (Caddy + Rails) | 2 | 1 GiB |
| `simples-nacional` | 1 | 256 MiB |
| `br-validators` | 1 | 256 MiB |
| **Total** | **6** | **3 GiB** |

- Só as instâncias ligadas e paradas: 6 × 2.592.000 s × 0,0000025 + 3 × 2.592.000 s ×
  0,0000025 = US$ 58 por mês. São Paulo fica na segunda faixa de preço do Cloud Run, mais cara:
  com ela, a conta refeita em 22/12/2026 dá **uns US$ 84 por mês, de US$ 255 a US$ 272 até
  18/03/2027**. O gasto real só aparece no painel do Google Cloud.
- O tempo atendendo pedidos custa quase 10 vezes mais por vCPU-segundo. Duas horas de duelo
  por dia no `duel-project` somam uns US$ 9 por mês.
- O nível gratuito mensal (180 mil vCPU-segundos e 360 mil GiB-segundos) desconta só uns
  US$ 5 por mês.
- Somando tudo, o teste fica perto dos US$ 300. Se o crédito acabar antes de 18/03/2027, os
  serviços param (sem upgrade, nada é cobrado). Uma vez por semana, confira em
  console.cloud.google.com → Faturamento → Visão geral o crédito que resta. Se faltar, o
  primeiro corte é tirar a instância sempre ligada do `simples-nacional` e do
  `br-validators` (`--min-instances 0`): economiza uns US$ 16 por mês e esses dois sites só
  demoram 1 ou 2 s no primeiro acesso.
- Cada publicação guarda duas imagens novas no Artifact Registry (0,5 GB grátis; depois,
  US$ 0,10 por GB por mês). É pouco perto das instâncias, mas uma regra de limpeza no
  repositório `projetos` ("manter as 10 versões mais recentes") evita o acúmulo.

## Conta (uma vez)

1. Em console.cloud.google.com, criar a conta e ativar o teste grátis. Nunca clicar em
   "Ativar conta completa".
2. No Cloud Shell, rodar o script que cria o Artifact Registry `projetos`, a conta de serviço
   `github-deploy` e o provedor `github` do Workload Identity, e copiar as três linhas que ele
   escreve para o topo do workflow.
