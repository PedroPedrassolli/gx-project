# Segurança

## Como avisar de uma falha

Use o aviso privado do GitHub: na aba **Security** deste repositório, clique em **Report a
vulnerability**. Só quem cuida do projeto vê o que você mandar.

Não abra issue nem conte a falha em público antes da correção.

Ajuda muito mandar:

- o que dá para fazer com a falha e onde ela aparece (tela, rota da API ou arquivo);
- os passos para repetir;
- a correção que você sugere, se tiver uma.

É um projeto pessoal, cuidado por uma pessoa só: a resposta pode levar alguns dias.

## O que vale testar

- O site no ar, <https://gx-project-two.vercel.app>, e este código.
- Teste só com a sua conta. Não mexa na conta, nos decks ou nos duelos de outros jogadores.
- Ficam de fora: derrubar o site (negação de serviço ou enxurrada de pedidos), engenharia
  social e os serviços que o projeto usa (Vercel, Supabase, Ably, Brevo, Cloudflare e
  GitHub). Falha num deles vai para o programa de segurança do próprio serviço.

## Versões

Só a versão no ar recebe correção.
