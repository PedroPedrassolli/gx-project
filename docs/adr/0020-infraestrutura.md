# ADR 0020: segurança da infraestrutura

- **Data:** 29/11/2026
- **Situação:** aceita (GXP-182).

## Contexto

O GXP-182 revisou o que fica fora do código: GitHub, Vercel, Supabase, Cloudflare Pages,
Brevo e os segredos (base: OWASP Top 10:2025, A02, A03 e A09). Parte disso só muda no painel:
a API que a automação usa não mexe em configuração de repositório nem de projeto, e senha e
chave quem gera e cola é o Pedro.

## Decisão

1. **GitHub.** Secret scanning, push protection e as atualizações de segurança do Dependabot
   já estavam ligados (grátis em repositório público). O CodeQL entra pela configuração padrão
   do GitHub (Ruby, JavaScript/TypeScript e Actions), sem workflow nosso para manter. O merge
   automático não espera por ele: alerta novo aparece na aba Security e chega por e-mail. O
   aviso privado de vulnerabilidade é o canal do `SECURITY.md`. Os workflows já seguiam o que
   o card pede: `permissions: {}` no topo e só o necessário em cada job, Actions fixadas por
   SHA (o Dependabot atualiza), nada de `pull_request_target`, zizmor na CI e o *Banco de
   produção*, que promove admin, só por disparo manual.
2. **Regras da `main`:** um ruleset impede apagar a branch e forçar push, e só aceita mudança
   por PR. Não pede aprovação nem checagem obrigatória: o merge automático já espera a CI, e
   uma checagem obrigatória com o nome antigo de um job travaria todo PR depois de renomeá-lo.
3. **Vercel.** Proteção dos deploys no padrão (só o domínio de produção é público; o endereço
   de cada deploy pede login na Vercel), todo segredo como variável sensível e o `APP_URL` sem
   valor, para os links dos e-mails irem para o domínio de produção. O Firewall fica no padrão:
   a mitigação de DDoS já é automática, e o limite por IP e por conta fica no Rack::Attack
   (ADR 0012), que entende a sessão. Num ataque, o Attack Challenge Mode e o bloqueio de IP
   ficam à mão no painel.
4. **Supabase.** O app só fala com o banco pelo pooler, com `sslmode=require`, e o
   `banco:fechar_api` liga o RLS e tira o acesso dos papéis da Data API de toda tabela nova,
   depois de cada migração. **Usuário do app sem poder de dono:** dá para fazer (o pooler aceita
   papel próprio, `papel.ref-do-projeto`; como o RLS fica ligado sem política, o papel precisa
   de `BYPASSRLS` ou de uma política em cada tabela), mas fica para depois. O ganho seria só
   tirar do app o poder de mudar o schema, porque quem tomasse o app já leria e mudaria os
   dados; o custo, duas senhas novas (o app e um papel só de leitura para o backup), mudanças
   no *Banco de produção* e uma troca de credencial na produção. Volta à mesa se outra pessoa
   ganhar acesso ao banco ou se entrar dado mais sensível.
5. **Backup.** O job *restaurar* do *Backup do banco* baixa o artefato da mesma execução, abre
   com a senha e restaura num Postgres local da versão do `pg_dump`, com o comando do README e
   `--exit-on-error`. Confere as cartas e a última migração contra a produção e que há contas.
   Ele não recebe a senha do banco, e no job do backup a senha só chega aos passos que a usam.
6. **Cloudflare Pages:** o site só tem as imagens (`cards/p`, `cards/m` e `cards/g`) e o
   `_headers`. O Pages já manda `nosniff`, e o `_headers` põe o cache de um ano. O token só
   precisa de Conta → Cloudflare Pages → Editar.
7. **Segredos:** a lista, quem usa, como trocar e o que fazer num vazamento ficam em
   `docs/SEGREDOS.md`.

## Alternativas consideradas

- **CodeQL num workflow nosso:** daria para escolher gatilhos e caminhos, mas é mais um
  workflow para manter e briga com a configuração padrão se alguém ligar as duas.
- **Checagens obrigatórias no ruleset:** travariam todo PR ao renomear um job da CI, e o merge
  automático já garante a CI verde.
- **Regra de limite no Firewall da Vercel:** barraria antes de a função rodar, mas não entende
  a sessão e tem cota própria no plano grátis; o Rack::Attack já cobre.
- **Restaurar o backup no mesmo job, com a senha do banco no ambiente:** um erro no
  `pg_restore --clean` podia apagar tabelas da produção.

## Consequências

- O que é de painel (CodeQL, aviso privado, ruleset, Supabase, Cloudflare, Brevo e verificação
  em duas etapas) fica na lista "Conferir nos painéis" do `docs/SEGREDOS.md`.
- O backup semanal leva uns 2 minutos a mais (repositório público: sem limite de minutos).
- O usuário do banco separado para o app fica como pendência conhecida.
