<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## BOSS Social

- Aplicação do módulo BOSS Social, em `social.boss.ao`. Quem usa é uma agência (ou um gestor de redes sociais): tem
  clientes, e cada cliente tem a sua marca, os seus posts e o seu link de aprovação. Segue as outras aplicações do
  BOSS: os mesmos estilos (`app/globals.css`), a mesma `Moldura` e a mesma `Folha`.
- Os dados vêm só das funções do esquema `social` (`lib/api.ts`; formas em `lib/tipos.ts`). As migrações estão no
  repositório `appbossao` (`supabase/migrations/*_social*.sql`). Nenhuma tabela se lê directamente.
- Papéis: gestor (o dono e os gestores da empresa são sempre gestor) e criador. Só o gestor liga contas, mexe na
  equipa, troca o link de um cliente e arquiva clientes.
- Um post anda por `ideia › preparar › aprovacao › pronto › publicado`. Com «o cliente aprova» ligado na marca, só o
  cliente (pelo link) ou um gestor o passam a pronto.
- Aprovação: página pública `/a?c=<código>` (`components/ecras/Aprovar.tsx`), sem conta nem senha, com um link
  permanente por cliente que mostra todos os posts à espera. Chama as funções com a chave pública e sem sessão
  (`cliente.*` em `lib/api.ts`). É a pessoa da agência que envia o link do seu próprio WhatsApp ou e-mail
  (`components/PartilharLink.tsx`): o BOSS não envia mensagens a ninguém.
- Publicação: à mão («Já publiquei», com o link) ou sozinha, por uma conta ligada (Buffer, ou Facebook e Instagram
  directos). As chaves e os tokens ficam no Vault da base e só a função `social-publicar` (appbossao) os lê: nenhum
  ecrã nem resposta os devolve. Uma conta ligada só publica depois de escolhida na ficha do cliente (separador
  «Redes»). A ligação directa à Meta só aparece quando a função tem `META_APP_ID` e `META_APP_SECRET`.
- Ficheiros: balde público `social`, em `<empresa>/<post>/<nome>` (logótipos em `<empresa>/marcas/<nome>`); as imagens
  são convertidas para JPEG no navegador (`lib/ficheiros.ts`), porque o Instagram só aceita JPEG.
- BOSS AI (`social-ia`, appbossao): propõe ideias e legendas com a ficha da marca. Não grava nem envia nada: a pessoa
  escolhe e guarda. Para o modelo segue só a marca, os títulos dos últimos posts e os textos e números dos posts que mais e menos resultaram, sem o contacto do cliente.
- Trabalho em lote e repetido: «Enviar ao cliente» (`components/EnviarAoCliente.tsx`, função `posts_pedir_aprovacao`)
  passa de uma vez os posts «A preparar» escolhidos para «À espera do cliente» e mostra o link para partilhar (os
  vazios, sem legenda nem ficheiro, não seguem); «Duplicar o post» (`components/DuplicarPost.tsx`) cria um post novo
  «A preparar», para o mesmo cliente ou outro, e copia os ficheiros no navegador; «Planear o mês»
  (`components/PlanoDoMes.tsx`) pede ao BOSS AI uma ideia por dia livre e grava as que ficarem com `posts_criar`.
- Publicar à mão (`components/PublicarAMao.tsx`, `lib/partilha.ts`): «Partilhar para as redes» só aparece nos
  aparelhos que partilham ficheiros (telemóveis) e abre a aplicação da rede com os ficheiros, com a legenda copiada;
  «Descarregar» guarda todos com nome. Os ficheiros lêem-se com `fetch`: o serviço do R2 só o deixa a partir de
  `social.boss.ao` (e de `localhost:3000` nos testes); noutro endereço o ecrã mostra os ficheiros um a um.
- Legenda por rede (`lib/limites.ts`, `components/VersoesPorRede.tsx`): cada rede escolhida tem o seu limite (X 280,
  contado como o X conta: um link vale 23 e um emoji 2; Threads 500; Instagram 2196; TikTok 2200 num vídeo; YouTube sem
  `<` nem `>`). Quando a legenda principal não cabe, o post ganha a versão dessa rede (`legendas_rede`), escrita à mão
  ou com «Encurtar para o X» do BOSS AI; com uma rede acima do limite, o post não vai ao cliente nem fica pronto (a base
  recusa o mesmo, `social._acima`). O cliente vê «No X sai assim:», «Publicar à mão» copia a versão de cada rede e a
  publicação automática envia a versão certa. `lib/limites.ts` é cópia de `supabase/functions/_shared/social-limites.ts`
  (appbossao) e `base-de-testes/limites_casos.json` tem os casos comuns: mude os dois sítios juntos
  (`node --no-warnings --test base-de-testes/limites.test.mjs`).
- Avisos à equipa (`social.avisos`, função `social-avisos`, appbossao): quando o cliente aprova ou pede alteração e
  quando uma publicação falha, a equipa da agência recebe um aviso no telemóvel (Progressier). O cliente nunca é
  contactado pelo BOSS. Sem `PROGRESSIER_SOCIAL_APP_ID` e `PROGRESSIER_SOCIAL_API_KEY` na função, os avisos ficam na
  fila e nada se envia.
- Mais simples de usar: o post e a ficha do cliente guardam-se sozinhos (`components/GuardarSozinho.tsx`: pouco depois
  de parar de escrever, ao sair do ecrã e antes de fechar o separador; compara com o que foi guardado da última vez, não
  com o que a base devolve). Datas com um toque (`components/DatasRapidas.tsx`). No quadro: procura (sem acentos),
  «Os meus posts» (o responsável do post, «Quem trata» no editor), botão do passo seguinte no cartão e, no computador,
  arrastar entre colunas (as mesmas passagens que `post_mover` deixa) e no calendário para outro dia (à mesma hora).
  No post: largar ficheiros em cima e arrastar para ordenar o carrossel; «Ver como o cliente vê» usa o `Cartao` de
  `Aprovar.tsx`.
- Relatório do mês por cliente (`/relatorio?m=<marca>&mes=AAAA-MM`, `components/ecras/Relatorio.tsx`, função
  `relatorio_mes`): o que saiu no mês com os links de cada rede, por rede, aprovados e alterações pedidas, e o que já
  está marcado para o mês seguinte. Sem o título nem as notas da agência. A agência envia o resumo do seu WhatsApp ou
  e-mail, ou guarda em PDF (a impressão sai sempre em claro e sem a moldura).
- Quando publicar (`components/Publicar.tsx`, `components/HorariosBuffer.tsx`): «Próximo espaço livre» não mexe em
  ninguém; «Primeiro da fila» toma a hora do primeiro post do cliente e cada um dos seguintes passa para a hora do que
  vem a seguir, até um horário livre. As contas vêm da acção `horarios` (`empurra`), o ecrã mostra quem muda de hora, e
  `social.fila_primeiro` grava tudo de uma vez (ou recusa, se a fila mudou). Com posts a empurrar, nunca vem escolhido.
- Resultados (separador «Resultados» do cliente, `components/Resultados.tsx`, função `resultados`): os números dos
  posts lidos no Buffer uma vez por dia (função `social-publicar`, acção `metricas`, appbossao), incluindo os posts
  feitos fora do BOSS; totais contra o mesmo número de dias antes, por rede, lista por envolvimento, alcance ou data, e
  «O que está a resultar» (`lib/resultados.ts`: formato, duração dos vídeos, período do dia e dia da semana em Luanda,
  tamanho da legenda, pedido de comentários; só com 8 posts ou mais e grupos de 3; testes em
  `base-de-testes/resultados.test.mjs`). A chave do Buffer precisa de `insights:read`; sem ela o separador mostra o erro.
  Os números também aparecem em cada rede do post e no relatório do mês. O BOSS AI usa os melhores e os piores posts
  ao propor ideias e legendas.
- Páginas públicas `/privacidade` e `/eliminar-dados` (`components/PaginaLegal.tsx`, sem conta): exigidas pela Meta
  para a aplicação do Instagram e do Messenger. O responsável e o e-mail de contacto mudam-se em `PaginaLegal.tsx`.
- Português de Angola formal, com palavras simples.
- As provas da base correm em `base-de-testes/provas_*.mjs`, contra a base de testes, com as contas de
  `01_dados_agencia.sql` (a senha vem da variável `SENHA`, nunca fica no repositório). `dados_de_exemplo.mjs` arquiva o
  que as provas deixaram e cria três clientes com posts em todos os estados, para ver os ecrãs.
