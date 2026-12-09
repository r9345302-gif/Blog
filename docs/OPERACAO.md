# Guia de operação

## Autores e transparência (Fase 2)

**Rode `supabase/patches/008-autores.sql` ANTES de publicar este código.** O patch é idempotente e o bloco DESFAZER fica no final. Se faltar essa atualização, a publicação deve falhar, sem substituir o site anterior.

- Admin → **Autores**: cadastre pessoas reais, equipes editoriais ou assistentes de IA; preencha função, biografia, aviso de transparência, foto https e links. A ordem numérica controla a listagem. É possível editar, ativar/desativar e excluir.
- Os links são um objeto JSON, por exemplo `{"Site":"https://exemplo.com"}`. Não declare revisão humana se ela não aconteceu.
- Os perfis ativos aparecem em **Sobre nós → Sobre os autores**, com página própria em `/autor/slug`, artigos e informações de autoria para os buscadores. Entram no sitemap; a verificação antes da publicação exige suas páginas.
- Posts que já tenham `author_id` vinculado mostram o nome com link, função, biografia e aviso do perfil. O aviso global sobre IA continua. Cadastrar um perfil **não altera nem vincula os artigos antigos automaticamente**: o vínculo opcional é `posts.author_id` no banco. Posts sem vínculo, ou com perfil inacessível, mantêm `author_name`, como antes.
- No final das configurações de cada nicho estão os perfis permitidos e seus pesos. O modo padrão **fixo** mantém a assinatura do nicho. No modo **rodar**, o robô sorteia um perfil ativo a cada publicação, respeitando os pesos e evitando repetir o autor do último post do nicho; se não houver perfil ativo, volta à assinatura do nicho.
- Excluir um perfil não exclui seus posts: o vínculo vira nulo. Desativar retira a página e devolve a assinatura antiga nos posts; o site estático reflete isso somente após nova publicação.
- Salvar nichos continua preservando `next_run_at` e `paused_reason`, salvo mudança proposital da próxima publicação.
- O texto de **Sobre nós** (Configurações gerais → Sobre) usa uma regra simples: parágrafos separados por linha em branco e subtítulos em linhas que começam com `## `. O primeiro parágrafo é o que aparece no rodapé, então precisa se sustentar sozinho em até 200 caracteres.

### Arquivos e testes da Fase 2
Patch/schema: `supabase/patches/008-autores.sql`, `supabase/schema.sql`.
Site: `src/lib/types.ts`, `src/lib/api.ts`, `src/components/blog/PostAuthor.tsx`, `LoadMoreList.tsx`, rotas `autor.$slug.tsx`, `post.$slug.tsx`, `sobre.tsx` (árvore de rotas regenerada automaticamente).
Painel: `AuthorsTab.tsx`, `AdminApp.tsx`, `NichesTab.tsx`.
Robô e publicação: `src/lib/pipeline-core.ts` (somente função pura), `scripts/author-pages.ts`, `build-sitemap.ts`, `verify-build.ts`.
Testes: `src/components/blog/PostAuthor.test.tsx`, `src/components/admin/AuthorsTab.test.tsx`, `scripts/tests/authors.check.ts`.
Guia técnico: `AGENTS.md`; acompanhamento: `roadmap.md`.

Rodar localmente: `bunx vitest run --maxWorkers=2` e `node --experimental-strip-types --test scripts/tests/*.check.ts`.
Após aplicar o patch e publicar, teste cadastrar um perfil e vincular um post, abrir o link do autor e voltar ao artigo; depois desative o perfil e republique para conferir o retorno à assinatura anterior. A aplicação do patch e esse fluxo com o banco real não são substituídos pelos testes com banco falso.

Para montar o sistema do zero, veja o [DEPLOY.md](../DEPLOY.md). Aqui está o dia a dia e o "o que fazer se…".

## Onde olhar primeiro

**Admin → Saúde do robô.** Mostra a última execução do robô, o último post publicado, o último erro, se há mudanças esperando para ir ao ar, quantos posts aguardam revisão, a situação de cada nicho e os erros recentes. Verde = tudo bem. Vermelho = o robô não executa há mais de 1 hora.

## Rotina sugerida (5 minutos por semana)

1. Abra Saúde do robô: está verde? Algum nicho pausado? Algum erro repetido?
2. Posts → aprove ou ajuste o que está em Revisão.
3. Comentários → "Só pendentes": aprove ou apague.
4. Uma vez por mês: confira em Supabase → Storage → `backups` se há um backup recente.

## O que fazer se…

### O robô parou ou não está postando
1. Saúde do robô: vermelho significa que ele não executa há mais de 1 hora.
2. GitHub → Actions → **Robô de posts (IA)**. Se o workflow estiver desativado, clique em "Enable workflow". O GitHub desliga agendamentos de repositório público depois de 60 dias sem atividade; o workflow **Manter agendamentos ativos** reativa tudo toda segunda-feira.
3. Se a última execução está vermelha, abra o passo que falhou. Se aparecer "SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios", falta um secret ou uma variable (veja o DEPLOY.md, seção 3).
4. Se está verde e não há posts novos, é normal em dois casos: nenhum nicho venceu ainda (cada nicho publica no máximo 1 vez por dia, na hora configurada) ou o nicho está pausado ou desativado.
5. Para testar agora: Actions → Robô de posts (IA) → Run workflow.

### Um nicho aparece como "Pausado"
O robô tenta de novo com espera crescente e só pausa depois de 5 falhas em 24 horas. A pausa se desfaz sozinha depois de cerca de 12 horas. O motivo aparece na própria lista de nichos e em Saúde do robô → Erros recentes. Para tentar antes: abra o nicho, clique em "Retomar" e ajuste "Próxima publicação" para agora.

### Aprovei ou editei algo e o site não mudou
A mudança entra no ar em até uns 20 minutos (a próxima rodada do robô pede a recriação). Saúde do robô → Site mostra se há mudanças esperando. Se passar muito disso, abra Actions → **Publicar site**: se estiver vermelho, o passo "Verificar o site gerado" diz o que faltou, e o site anterior continua no ar enquanto isso. Só como último recurso, crie a variável `VERIFY_BUILD` com o valor `off` para publicar sem a verificação.

### Clico num post ou assunto e a página não muda (só abre recarregando)
Isso aconteceu no site ao vivo em 09/12/2026 e a causa era o site publicado estar desatualizado: o rodapé da versão antiga dizia "Powered by Supabase & Next.js" e mostrava seções ("Mais lidas", "Também pode gostar") que não existem no código atual. O código atual usa `<Link>` do roteador em todos os links internos, com o prefixo da subpasta (`/Blog/`), e a navegação sem recarregar é coberta pelo teste `src/test/app-routing.test.tsx` (navega da home para um post e um nicho e volta). Se voltar a acontecer: abra Actions → **Publicar site** e veja se a última execução está verde — se estiver vermelha, o site antigo continua no ar e o passo "Verificar o site gerado" diz o motivo. Depois de um deploy verde, limpe o cache do navegador (ou abra em aba anônima) e clique de novo sem recarregar.

### Erros do Gemini
- **429 / limite de uso:** a cota é da chave daquele nicho. O robô tenta aquele nicho de novo em 1 hora e segue para os outros, que têm chaves próprias. Se a cota do dia acabou, só volta quando ela renovar.
- **403 ou "API key not valid":** a chave está errada ou foi revogada. Troque a chave daquele nicho (próximo item).
- **503 / sobrecarga:** passageiro; o robô repete até 5 vezes no mesmo modelo (cerca de 2 minutos) e, se o pico continuar, escreve com o modelo reserva (`gemini-3.5-flash-lite` e, depois, `gemini-flash-lite-latest`). Só falha a rodada se todos estiverem fora.

### Quero trocar a chave do Gemini de um nicho
1. Crie uma chave nova no Google AI Studio (uma por assunto).
2. Admin → Nichos → abra o nicho → **Inteligência artificial (Gemini)** → cole a chave (e o modelo, se quiser) → **Testar** → **Salvar chave**.
3. Revogue a chave antiga no Google.
4. Não existe chave geral: um nicho sem chave própria não publica, e a cota de um assunto não consome a do outro. As tarefas gerais (capas, imagens no corpo, artigos antigos) alternam entre as chaves cadastradas.

### As capas com IA não aparecem
1. Configurações gerais → "Imagens de capa (IA)": a opção está marcada?
2. A API de imagens do Gemini é paga: a chave precisa ser de um projeto com faturamento ativo. Sem isso o erro é 429 e os artigos seguem normais, com a capa de cores.
3. Saúde do robô → Erros recentes: procure o passo `cover`.
4. O robô gera até 2 capas por rodada e no máximo 20 por dia (variável `MAX_COVERS_PER_DAY`), e só para artigos dos últimos 60 dias.

### Chegou spam nos comentários
Comentários com link entram como pendentes. Admin → Comentários → "Só pendentes" → aprove ou apague. O site também limita comentários por visitante e por hora, e tem um campo-isca contra robôs.

### Perdi o app autenticador
No SQL Editor do Supabase, remova o segundo passo da sua conta e entre só com a senha para ativar de novo:
```sql
delete from auth.mfa_factors
where user_id = (select id from auth.users where email = 'SEU_EMAIL');
```

### Um artigo saiu ruim
Admin → Posts: edite, volte para rascunho ou exclua. Em assuntos delicados, marque o nicho como "Tema sensível": todo artigo vai para revisão e ganha um aviso no fim.

### Perdi dados ou apaguei algo sem querer
1. Supabase → Storage → `backups`: veja os nomes dos arquivos (um por semana, os 8 mais recentes).
2. GitHub → Actions → **Restaurar backup** → Run workflow. Informe o nome do arquivo e deixe "confirmar" vazio: é só uma conferência, nada muda.
3. Se estiver tudo certo, rode de novo digitando **RESTAURAR** em "confirmar". A restauração recria o que sumiu e corrige o que mudou; não apaga o que existir a mais.

### Mudar o endereço do site
Sem domínio próprio, o endereço depende do nome do repositório (variável `SITE_BASE`). Com domínio próprio, use a variável `CUSTOM_DOMAIN` e apague `SITE_BASE`. Depois ajuste "Endereço do site" em Configurações gerais.

### Desfazer uma mudança no banco
Cada arquivo de `supabase/patches/` termina com um bloco "DESFAZER". Rode só o bloco do patch que quer reverter.

## Custos e limites

- **Textos do Gemini:** dependem do plano da sua chave. Cada artigo usa poucas chamadas (escrita e SEO, mais algumas de ideias).
- **Imagens do Gemini:** pagas, cerca de US$ 0,04 por imagem no modelo padrão. Confira o preço atual na página de preços da API.
- **GitHub Actions e Pages:** gratuitos para repositórios públicos.
- **Supabase:** confira os limites do seu plano. Projetos gratuitos podem ser pausados por inatividade; o robô, rodando, mantém o projeto ativo.
- Cada nicho publica no máximo 1 artigo por dia (o intervalo mínimo é 1 dia).
- O site em subpasta do `github.io` tem limites de SEO (por exemplo, o `robots.txt` do site é ignorado). Envie o `sitemap.xml` ao Google Search Console.

## Segurança

Checklist (confirmado em 09/12/2026, salvo o último item):

- [x] Patch `003b` rodado no Supabase: visitantes leem só as colunas públicas dos nichos; comentários e avaliações só entram pelas funções `add_comment` e `rate_post`.
- [x] Cadastro público desligado (Supabase → Authentication → Sign In / Providers → "Allow new users to sign up" desligado).
- [x] Verificação em duas etapas (MFA/TOTP) ligada na conta admin.
- [x] Backup semanal num balde **privado** (`backups`); não inclui a chave do Gemini.
- [ ] **Pendente — só no painel do GitHub:** Settings → Code security → ligar **Secret scanning** e **Push protection**; Settings → Secrets and variables → Actions → apagar o secret **`GEMINI_API_KEY`** (não é mais usada: a chave do Gemini hoje é uma por nicho, em Admin → Nichos → Inteligência artificial). A API do GitHub não permite verificar esses itens por aqui — confira no painel.

### O que a CI verifica (e o que ainda não bloqueia)

- **Bloqueiam o merge:** testes do robô (`scripts/tests/*.check.ts`), testes do site (Vitest), verificação de segredos (`scripts/check-secrets.ts`) e lint **só dos arquivos alterados** no PR.
- **Ainda informativos:** `tsc --noEmit` (9 erros pré-existentes: 8 em `src/lib/pipeline-core.ts`, 1 em `src/routes/post.$slug.tsx`) e o lint do repositório inteiro (1.312 problemas, a maioria Prettier). Não rode formatação no repo inteiro para limpar isso: o diff ficaria enorme. Quando esses erros forem corrigidos, tire o `continue-on-error` do passo "Tipos" em `.github/workflows/ci.yml`.
- **Dependabot:** atualizações semanais de GitHub Actions e npm (`.github/dependabot.yml`, inclui `scripts/`). Revise os PRs dele como qualquer outro PR.

### Verificação de segredos

`scripts/check-secrets.ts` procura padrões de chave de verdade (JWT do Supabase, chave do Google, `sk-...`, atribuição de segredo com valor) nos arquivos versionados. Referências como `${{ secrets.X }}` e `process.env.X` não disparam. **Nunca imprime valores** — só arquivo, linha e o nome do padrão. Para rodar local:

```sh
node --experimental-strip-types scripts/check-secrets.ts
```

### Política de segurança do site (CSP)

O GitHub Pages não permite cabeçalhos HTTP, então a proteção vai por meta tag em `src/routes/__root.tsx`: nada de plugins, nada de `<base>` externo, formulários só para o próprio site, estilos e fontes só do próprio site, imagens do próprio site/`data:`/https, e rede só para o próprio site, o Supabase e as APIs do Google usadas pelo painel (teste da chave do Gemini e PageSpeed). Por isso o script do tema é um arquivo externo (`public/theme-init.js`), o campo-isca dos comentários é uma classe CSS (`.comment-honeypot`) e a cor da capa sem imagem vai por variável CSS via JavaScript (`.cover-color-field`).

O que a meta **não** cobre, de propósito: não há `script-src` — o HTML pré-renderizado do TanStack Start embute scripts inline de inicialização (hidratação e rolagem) que um `script-src 'self'` bloquearia e quebraria a navegação, e o Pages não entrega nonce nem cabeçalho por resposta. `frame-ancestors` e `X-Content-Type-Options` também não funcionam por meta. O componente de gráficos (`src/components/ui/chart.tsx`) injeta um bloco `<style>` que uma CSP estrita bloquearia — hoje ele não é usado por nenhum código do site; se voltar a ser usado, converta as variáveis para CSSOM como em `Cover.tsx`.

### Se uma chave vazar

1. Revogue a chave na origem (Supabase → Project Settings → API → girar a chave; Google AI Studio → apagar a chave do Gemini).
2. Atualize o secret no GitHub (Settings → Secrets and variables → Actions) — nunca cole a chave nova em conversa, print ou arquivo.
3. Se a chave chegou a entrar num commit, avise antes de reescrever o histórico: o projeto é conectado ao Lovable e reescrever commits publicados pode perder o histórico de lá.

## Para quem altera o código

```sh
node --experimental-strip-types --test scripts/tests/*.check.ts
```

Rode antes de enviar mudanças em `scripts/` ou em `src/lib/pipeline-core.ts`. A CI faz o mesmo. As regras para alterar o projeto estão no [AGENTS.md](../AGENTS.md).

## Fontes de referência (reescrever artigos de outros blogs)
- No nicho, ligue **"Usar fontes de referência"** e cole as fontes, uma por linha (feed RSS ou endereço do blog/página). Desligando, o nicho volta ao modo normal (ideias em 6 etapas).
- A cada rodada o robô lê até 3 páginas novas, o Gemini escolhe as do mesmo assunto e escreve um artigo novo mantendo números, preços, datas e nomes. Cada página é usada uma única vez. Os links internos das páginas lidas entram na fila (temas relacionados do próprio blog).
- As fontes podem estar em português, inglês ou outro idioma: o robô lê no original e escreve o artigo no idioma configurado em **Configurações gerais → Idioma**, traduzindo o texto e mantendo no original apenas nomes próprios, títulos de obras e termos consagrados.
- Vai para revisão quando o nicho está com **"Revisar antes de publicar"** ligado ou quando o assunto é marcado como sensível.
- Com a revisão desligada, trechos de 6 palavras iguais ao original e números que não aparecem nas fontes **não seguram o artigo**: ficam registrados como aviso no log de publicação (`Publicado: … | avisos: …`). Só um texto claramente incompleto (menos de 40% do mínimo de palavras) espera revisão, porque aí a geração falhou.
- Sites que bloqueiam robôs, exigem assinatura ou montam a página só com JavaScript são pulados.
- Sem página nova, o robô confere de novo em 3 h (não conta como falha).
- Riscos: reescrever não elimina direitos autorais, e o Google pode rebaixar sites de conteúdo reescrito em massa. Mantenha "Revisar antes de publicar" e "Citar as fontes" ligados.
- Só funciona no robô automático (o botão de rodar manual do painel mostra um aviso).

## Imagens de capa
- Por nicho, em **Imagem de capa**: seguir Configurações gerais, nenhuma, banco de fotos gratuito ou IA.
- **Banco gratuito:** cadastre a chave do Pexels ou do Unsplash em Configurações gerais (ou secrets `PEXELS_API_KEY` / `UNSPLASH_ACCESS_KEY`). O crédito do fotógrafo aparece abaixo da capa.
- **IA grátis:** crie os secrets `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_AI_TOKEN` (Cloudflare → Workers AI; cerca de 100 imagens/dia no plano gratuito) e o robô usa a Cloudflare no lugar do Gemini (que é pago). A variável `IMAGE_PROVIDER` força `gemini`, `cloudflare` ou `pollinations` (sem chave, sem garantia).
- A imagem dos blogs originais nunca é copiada: a IA cria uma capa nova a partir de uma descrição.

- **Excluir nicho** apaga também todos os posts dele (com comentários, avaliações e visitas). Não há como desfazer.

## SEO técnico

**Automático (o site faz sozinho):**
- Título da aba com no máximo 60 caracteres e descrição com no máximo 155 (cortados em palavra inteira, com "…").
- Artigos avisam ao Google que a capa pode aparecer grande (Discover/Pesquisa) e levam dois blocos de dados estruturados: o artigo (autor, capa, assunto, nº de palavras, editor com logo) e a trilha Início › Nicho › Artigo.
- "Atualizado em" (na tela e para o Google) só aparece se o artigo mudou 24 horas ou mais depois de publicado.
- Página inicial informa ao Google o nome do site e a logo (a imagem de compartilhamento das Configurações gerais).
- Capas sem texto alternativo usam o título do artigo; a capa do topo carrega primeiro.
- Tags com menos de 3 artigos publicados ficam fora do Google (noindex) e fora do sitemap. A busca interna também fica fora.
- O sitemap traz a data do artigo mais recente na página inicial e em cada nicho.

**Manual (só você pode fazer):**
- Enviar `https://SEU-USUARIO.github.io/Blog/sitemap.xml` no Google Search Console (Sitemaps). Como o site fica em subpasta, o Google não acha o sitemap sozinho pelo robots.txt.
- Pedir indexação de artigos importantes em "Inspeção de URL" no Search Console.

## Links internos (Fase 3)

- No fim de cada artigo, o site sugere até três artigos por tags em comum, nicho e data; não repete os artigos que já aparecem na lateral.
- A navegação **Artigo anterior / Próximo artigo** segue a data de publicação e fica dentro do mesmo nicho.
- A página de cada nicho reúne sua descrição e as tags mais usadas, com a quantidade de artigos em cada tag.
- Links internos escritos no Markdown recebem a subpasta `/Blog/` e não levam `nofollow`; links externos continuam com `noopener noreferrer nofollow`.
- Antes de publicar, o verificador avisa se algum artigo gerado não tem link interno de saída. Esse aviso não bloqueia a publicação; os erros de páginas ausentes ou caminhos sem `/Blog/` continuam bloqueando.

## Estrutura dos artigos (retenção e curiosidade)

A estrutura padrão fica em **Configurações gerais → Estrutura padrão de todos os posts** e é copiada literalmente no pedido enviado ao Gemini. Cada nicho pode substituí-la. A estrutura atual foi montada a partir do que os blogs de referência usam para segurar o leitor:

1. abertura com uma lacuna de curiosidade (sem entregar a resposta);
2. seções em forma de pergunta, respondidas na primeira frase;
3. um bloco de comparação (tabela ou antes/depois);
4. uma citação com a frase mais forte;
5. erro comum ou mito, com título específico do assunto (nada de "O que ninguém te conta");
6. passo a passo ou checklist;
7. perguntas frequentes;
8. fechamento que amarra o fio da abertura, linka um artigo interno e abre os comentários — **sem** título "Conclusão", "Considerações finais" ou "Próximos passos".

Regras que acompanham a estrutura: parágrafos de 2 a 4 frases, subtítulo a cada 200-300 palavras e números apenas quando estiverem nas fontes. A conta fecha em **6 a 8 seções `h2`** no total; o modelo antigo somava 9 e misturava títulos vagos com os novos.

**Dados na head.** A faixa de abertura do artigo (a capa ao fundo, com título e resumo) mostra três dados do tema — número curto, explicação e fonte, como "19,1% / dos lares têm só uma pessoa / IBGE, Censo 2022". Eles ficam na coluna `hero_facts` do post e substituem o antigo trio palavras/minutos/ano; o tempo de leitura passou para a linha do autor. O robô pede os três dados ao Gemini e só aceita o que o artigo sustenta: o número precisa aparecer no texto e a fonte só é exibida se o órgão também for citado nele (`normalizeFacts`, em `src/lib/pipeline-core.ts`). Sem dado confiável, a faixa volta ao trio antigo. O bloco "O essencial em 30 segundos" saiu da estrutura.

**Checagens automáticas de estrutura (viram aviso no log, não bloqueiam quando a revisão está desligada):**
- no mínimo **4 seções `h2`**, com subtítulo em forma de pergunta ou afirmação que alguém pesquisaria ("Em qual episódio…", "Quem é mais forte…"); títulos genéricos como "Introdução", "Conclusão" e "Saiba mais" são proibidos e a estrutura pede de 6 a 8;
- **pelo menos uma lista ou tabela**; comparações com 3 ou mais personagens/jutsus/arcos exigem tabela (bloco `table`, primeira linha é o cabeçalho);
- **3 a 5 links internos** distribuídos no corpo, mais um link para a página do assunto (`/nicho/<slug>`) no último bloco. Antes o robô não recebia a lista de artigos publicados e nenhum post tinha link no corpo.
- Regras que falharem aparecem no histórico como `estrutura: poucas seções`, `estrutura: sem lista nem tabela` ou `estrutura: poucos links internos`.

## Imagens das fontes (modo Fontes de referência)

- A opção **Imagem de capa** do nicho manda em tudo: **Seguir Configurações gerais** usa a imagem da página original (comportamento clássico do modo fontes); **Banco de fotos gratuito** usa Pexels/Unsplash e troca, uma única vez, a capa antiga vinda da fonte (crédito `Imagem: ...`); **Gerada por IA** deixa a capa para o Gemini; **Nenhuma** usa a capa de cores. Com banco ou IA, o miolo do artigo também não puxa imagens do outro blog. A decisão fica em `scripts/image-policy.ts`.
- Só páginas de artigo entram na fila: listas de categoria, tag, autor e busca servem apenas para descobrir links (antes, o menu de uma categoria podia ser "reescrito" como se fosse artigo).
- Ao ler a página, o robô escolhe a imagem pela nota de cada `img` + `og:image`: ganha a que tem o nome do assunto no arquivo ou no `alt`, e vale mais ainda quando o nome aparece nas 3 primeiras palavras do título (quem o artigo cita, ex.: "Sasuke…"). Miniatura de YouTube (maxresdefault) e logotipo perdem pontos. Com isso a capa mostra o personagem, não um conceito ou um cosplay.
- No modo automático, a capa vem sempre da **fonte principal** (`source_urls[0]`), nunca de uma fonte secundária: é o texto que definiu o título e o personagem.
- O artigo reescrito recebe essa imagem como capa: é baixada na **maior versão disponível** (o robô tenta o arquivo original sem o sufixo de tamanho, tipo `foto-740x400.jpg` → `foto.jpg`), gravada em **JPEG de até 2048 px, qualidade 92 e cor completa (4:4:4)** — que não lava os vermelhos do Sharingan nem borra as bordas — mais a miniatura **WebP de 960 px**. O crédito `Imagem: dominio` aparece abaixo da capa, no Storage `post-images`.
- O site entrega as duas versões (`srcSet`): o cartão baixa a miniatura de 960 px e o topo do artigo pede o arquivo grande na tela retina — antes era a mesma imagem em todo lugar, e o navegador esticava a pequena. Toda troca de qualidade usa um caminho novo (`-hd`), porque o Storage guarda a versão antiga por 1 ano.
- Quando a fonte só tem imagem pequena (menos de 1280 px), a capa é ampliada com Lanczos e uma nitidez leve: o topo do artigo é largo e a miniatura esticada ficava borrada.
- Capas antigas de fonte feitas em resolução baixa são refeitas uma vez, automaticamente, e o passo fica registrado como "capa em alta definição".
- No modo automático, sem imagem na fonte o artigo segue para o banco gratuito (Pexels/Unsplash) ou para a IA, conforme a configuração do nicho.
- Até 5 capas por rodada; depois de uma falha, o mesmo artigo não é tentado de novo por 24 h (aba Saúde do robô).
- O `robots.txt` é lido com curinga de verdade: `Disallow: /category/*/page/` bloqueia só a paginação, não a categoria usada como fonte.
- Os links de cada fonte saem do corpo da página (não do menu), só da mesma área editorial da fonte (`/anime/...` não puxa `/games/`) e só do tema quando ele rende links suficientes; contato, sobre e páginas parecidas ficam de fora.
- A reescrita é tentada até 3 vezes e fica a versão com menor sobreposição ao original; nomes próprios e fatos com nome não contam como cópia. Acima de 6% de sobreposição (ou texto abaixo de 80% do mínimo), fica o aviso no log — e a revisão só acontece se o nicho pedir.

## Um assunto por artigo

O título é a primeira barreira. `mixedTitle()` (em `src/lib/pipeline-core.ts`) reprova título que junta dois temas com "e"/"x"/"vs": dois lados, cada um com pelo menos duas palavras de conteúdo, sem termo em comum. Comparação explícita ("quem é mais forte", "diferenças") não conta como mistura, porque ali os dois nomes respondem a uma única pergunta. Quando o título é reprovado, a geração é refeita com o aviso e, se o modelo insistir, o artigo vai ao ar com o aviso no log — a revisão do nicho continua mandando.

Dentro do texto, a regra do gancho vale como instrução do prompt: se o artigo muda de foco (do filme para o poder, do personagem para o arco), a primeira frase da seção nova precisa dizer por que aquilo se liga ao que veio antes. Se não houver como ligar, a seção é cortada. Duas metades sem ponte são dois artigos colados, e isso o leitor percebe na hora.

## Fontes e desempenho

As fontes (Archivo e Newsreader) ficam no próprio repositório, em `src/assets/fonts`, com `@font-face` em `src/fonts.css`. O `head` só pré-carrega os dois recortes `latin`; o Google Fonts saiu do caminho crítico e o bloqueio de renderização caiu de ~730 ms para ~160 ms.

A chave do PageSpeed Insights (opcional) fica em **Configurações gerais → Desempenho (PageSpeed Insights)**, guardada em `secret_settings.pagespeed_api_key`, com botão **Testar** que roda uma medição na página inicial.

## Imagens no corpo do artigo

Depois da capa, o robô volta à página da fonte e escolhe até duas imagens do corpo (fora a que virou capa, fora logo, ícone, avatar e gif). Elas viram WebP de até 1200 px, com crédito em itálico, e entram entre as seções: antes do terceiro e do sexto H2. O artigo também ganha um bloco de dois cartões com as capas de artigos irmãos depois da quarta seção.

Cada artigo recebe as imagens uma única vez (marcador em `pipeline_runs`, passo `inline`); falha não é repetida nas 24 h seguintes. A marca `inline1` no caminho do Storage permite refazer as imagens com um endereço novo quando a qualidade mudar.

## Capas: três tamanhos por imagem

Cada capa existe em três arquivos no Storage, com o mesmo nome e sufixos diferentes:

| Arquivo | Tamanho | Onde aparece |
| --- | --- | --- |
| `<slug>-hd2.jpg` | até 2048 px, JPEG 4:4:4 | topo do artigo em tela grande |
| `<slug>-hd2-thumb.webp` | 960 px | cartões grandes e celular |
| `<slug>-hd2-mini.webp` | 240 px | cartões laterais (112 px) e bloco "Continue lendo" (88 px) |

Nada é ampliado: a capa é gerada no tamanho da fonte, no máximo 2048 px. Ampliar uma imagem pequena só cria borrão. A `mini` é reduzida com Lanczos e recebe nitidez leve, porque o downscale puro amolece as bordas.

O cartão informa a própria largura (`box` no componente `Cover`), então o navegador escolhe o arquivo certo em vez de baixar 960 px para um quadrado de 112 px. Sem isso, a imagem pequena saía borrada: o navegador reduzia 960 px na hora de pintar. A lateral usa 112 px (o maior quadro que a `mini` de 240 px cobre sem esticar até em tela retina 2×); em telas mais densas o navegador sobe sozinho para a de 960 px.

Para refazer todas as capas (por exemplo, depois de mudar a qualidade), troque `COVER_TAG` em `scripts/source-covers.ts` **e** em `src/components/blog/Cover.tsx`. A fila de capas compara o nome do arquivo com a tag atual: tudo que estiver numa tag antiga é refeito uma vez, e o banco só passa a apontar para os arquivos novos depois que eles já foram enviados.

## Marca do site

Os arquivos ficam em `public/`: `favicon.ico` (16 a 256 px), `icon-32.png`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (180 px, com fundo creme porque o iOS pinta de preto o que for transparente), `logo-mark.png` (240 px, usado no cabeçalho e no rodapé) e `og-pauta.png` (1200×630, imagem padrão de compartilhamento).

O `head` declara os ícones e o `site.webmanifest` em `src/routes/__root.tsx`. A imagem de compartilhamento padrão é `site_settings.og_image_url`; cada artigo usa a própria capa quando existe.

Para trocar a marca, exporte o PNG com fundo transparente, gere os tamanhos e substitua os arquivos em `public/`. Manter os mesmos nomes evita mexer no código.

## Tema escuro, menu mobile e estados vazios (dezembro/2026)

- **Tema escuro:** botão de sol/lua no cabeçalho (sempre visível, inclusive no celular). A escolha é salva no navegador do visitante; sem escolha, vale a preferência do sistema.
- **Menu mobile:** o botão hambúrguer anuncia se está aberto ou fechado, fecha com Escape e ao trocar de página, e o painel traz um campo de busca.
- **Home sem repetição:** quando não há artigos fora do destaque, a seção "Últimas publicações" mostra um convite para ver todos os artigos, em vez de repetir os destaques.
- **Nicho sem artigos:** a página do assunto explica que ainda não há artigos e oferece os botões "Ver todos os artigos" e "Buscar artigos".
