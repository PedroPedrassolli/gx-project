# ADR 0018: perfil

- **Data:** 29/11/2026
- **Situação:** aceita (GXP-171; as telas no GXP-178).

## Contexto

O Pedro pediu em 28/11 um perfil, mas o social (amigos, perfil público, ver o perfil de outro)
não existe até segunda ordem: só o próprio jogador vê o dele. As partidas saem do banco quando
o prazo do replay vence (30 dias, e 7 depois do GXP-172), então estatística não pode ser
contada nelas na hora de mostrar.

## Decisão

1. **Contadores em `player_records`**, uma linha por conta: vitórias, derrotas e empates contra
   jogadores e contra personagens, desistências, a sequência de vitórias atual e a melhor. Somam
   no fim de cada duelo, na mesma transação do prêmio (`Matches::Game#reward`, depois do DP e da
   vitória contra o personagem), com a linha travada. O duelo encerrado pelo admin não conta.
   Empate e derrota zeram a sequência; a melhor fica.
2. **Desistência** conta para quem desistiu (a derrota por prazo não é desistência).
3. **Preenchimento:** em 29/11/2026, uma migração refez os contadores com as partidas acabadas que
   ainda estavam no banco, na ordem em que acabaram. O que já tinha saído do banco não voltou. O
   código dela saiu em 26/12/2026 (GXP-410), porque já tinha rodado.
4. **Avatar** (`users.avatar`): as três cores dos dormitórios (`red`, `yellow` e `blue`, sempre
   liberadas) ou a carta-símbolo de um personagem já vencido (`character:<id>`, imagem do nosso
   servidor de imagens). Sem escolha, ou com um personagem que saiu da lista ou que a conta não
   venceu, vale o padrão (a inicial). A sessão traz o avatar resolvido, para o topo.
5. **`GET /api/me/profile`** (só a própria conta): apelido, avatar, membro desde, nível com o DP
   do nível atual e do próximo (nada no nível 99), saldo, contadores, personagens vencidos com
   as cartas, desafios, coleção, decks e a lista de avatares com o que falta para liberar.
   `PATCH /api/me/avatar` troca e devolve o usuário; `GET /api/me/dp` é o extrato, do mais novo
   para o mais velho, 20 por vez.
6. **LGPD:** a exportação traz o avatar e os contadores; a exclusão da conta apaga os dois. A
   política de privacidade diz isso.

## Consequências

- O GXP-172 pode encurtar o replay para 7 dias sem perder estatística.
- **Telas (GXP-178):** a página é `/perfil`, aberta pelo círculo do topo; `/conta` leva para
  ela, e a conta (dados, sair, baixar os dados e excluir) virou a última seção. O avatar é
  trocado num modal: os bloqueados ficam desativados com "Vença X para liberar", e o topo muda
  na hora. Os resultados contra jogadores e contra personagens saem em frases, porque a tabela
  não cabia em 320 px. No celular, o nível continua aparecendo no perfil (só o topo o esconde).
