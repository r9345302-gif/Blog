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

**Admin → Saúde do robô.** Mostra a última execução do robô, o último post publicado, o último erro, se há mudanças esperando para ir ao ar, a cadência do dia (publicados hoje, próxima janela e próximo nicho da fila), a lista de posts aguardando revisão (título, idade e motivo resumido, com destaque para quem passa de 24 h), a situação de cada nicho e os erros recentes. Verde = tudo bem. Vermelho = o robô não executa há mais de 1 hora.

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
   - "Na fila" não é erro: a hora marcada é quando o assunto entra na fila, e ele é publicado na rodada seguinte. Se sobrar fila, a rodada já pede a próxima na hora (até 6 seguidas), porque o GitHub atrasa e às vezes pula horários agendados.
5. Para testar agora: Actions → Robô de posts (IA) → Run workflow.

### Um nicho aparece como "Pausado"
O robô tenta de novo com espera crescente e só pausa depois de 5 falhas em 24 horas. A pausa se desfaz sozinha depois de cerca de 12 horas. O motivo aparece na própria lista de nichos e em Saúde do robô → Erros recentes. Para tentar antes: abra o nicho, clique em "Retomar" e ajuste "Próxima publicação" para agora.

### Aprovei ou editei algo e o site não mudou
A mudança entra no ar em até uns 20 minutos (a próxima rodada do robô pede a recriação). Saúde do robô → Site mostra se há mudanças esperando. Se passar muito disso, abra Actions → **Publicar site**: se estiver vermelho, o passo "Verificar o site gerado" diz o que faltou, e o site anterior continua no ar enquanto isso. Não existe chave para desligar a verificação (`VERIFY_BUILD` foi removida): corrija a causa e rode de novo. A verificação confere HTML pré-renderizado (não casca SPA), canonical único, um H1 dentro de `<main>` por página, cabeçalhos de tabela com `scope`, links internos e âncoras, sitemap, feeds com os artigos publicados e links de saída dentro do corpo de cada artigo; o workflow também não aceita mais o antigo fallback `_shell.html`.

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

- Ao abrir um artigo que tem revisão editorial datada por `updated_at` (`src/lib/edicao.ts`), o editor já carrega o texto revisado. Salvar, aprovar ou despublicar grava o conteúdo revisado e substitui as tags antigas pelas tags da revisão na mesma operação; depois disso o `updated_at` muda, a camada deixa de se aplicar e a edição do painel prevalece. Se a troca de tags falhar, o post é salvo, mas o painel avisa para corrigir as tags no Supabase antes de republicar.
- Os três artigos novos de 15/12 usam a revisão por impressão digital exata de `updated_at` (`revisoesNovas`): qualquer edição posterior do painel tem precedência. Os textos revisados completos ficam em `src/lib/revisao-conteudo.ts` e são validados pelos testes de evidências antes do build.
- Excluir um post com revisão datada também usa comparação por `updated_at`; se outra edição tiver acontecido no meio, a exclusão não é confirmada e o painel pede para recarregar.

### Perdi dados ou apaguei algo sem querer
1. Supabase → Storage → `backups`: veja os nomes dos arquivos (um por semana, os 8 mais recentes).
2. GitHub → Actions → **Restaurar backup** → Run workflow. Informe o nome do arquivo e deixe "confirmar" vazio: é só uma conferência, nada muda.
3. Se estiver tudo certo, rode de novo digitando **RESTAURAR** em "confirmar". A restauração recria o que sumiu e corrige o que mudou; não apaga o que existir a mais.

### Mudar o endereço do site
O deploy publica na raiz do domínio próprio (`pautablog.com.br`, gravado em `CNAME` pelo workflow) e fixa `SITE_BASE=/` para o build. A variável `SITE_BASE` ficou obsoleta no repositório e é mantida apenas para builds locais de teste; não configure outra subpasta no GitHub Actions. O `robots.txt` e o `sitemap.xml` são gerados com os caminhos da raiz, e "Endereço do site" em Configurações gerais deve ser `https://pautablog.com.br`.

### Desfazer uma mudança no banco
Cada arquivo de `supabase/patches/` termina com um bloco "DESFAZER". Rode só o bloco do patch que quer reverter.

## Custos e limites

- **Textos do Gemini:** dependem do plano da sua chave. Cada artigo usa poucas chamadas (escrita e SEO, mais algumas de ideias).
- **Imagens do Gemini:** pagas, cerca de US$ 0,04 por imagem no modelo padrão. Confira o preço atual na página de preços da API.
- **GitHub Actions e Pages:** gratuitos para repositórios públicos.
- **Supabase:** confira os limites do seu plano. Projetos gratuitos podem ser pausados por inatividade; o robô, rodando, mantém o projeto ativo.
- Cada nicho publica no máximo 1 artigo por dia (o intervalo mínimo é 1 dia).
- O site é publicado em domínio próprio na raiz; o `robots.txt` da raiz aponta o sitemap e permite a indexação das páginas públicas. Ainda assim, envie o `sitemap.xml` ao Google Search Console e acompanhe a indexação por URL, sem tratar o envio como garantia de indexação.

## Para quem altera o código

```sh
node --experimental-strip-types --test scripts/tests/*.check.ts
```

Rode antes de enviar mudanças em `scripts/` ou em `src/lib/pipeline-core.ts`. A CI faz o mesmo. As regras para alterar o projeto estão no [AGENTS.md](../AGENTS.md).

## Revisão, autocorreção e fila que não trava

Desde 2026-12-17 o robô não prende um artigo inteiro por causa de uma afirmação pontual sem fonte:

- **Auditoria estruturada:** cada problema sai com tipo, severidade e as frases exatas. Falha técnica da auditoria registra a causa real no log e tenta uma vez de novo com payload menor (só as frases que exigem prova).
- **Loop de autocorreção (máx. 2 ciclos):** estatística sem fonte, taxa específica, valor oficial sem confirmação, exemplo não declarado e afirmação pontual são saneados sozinhos (a frase sai ou o número vira linguagem genérica/exemplo fictício declarado, com aviso no texto quando faz sentido) e o artigo é reauditado. As alterações ficam no log (`autocorreção: …`).
- **Auditoria fora do ar:** se o modelo falhar tecnicamente nos dois payloads, mas as checagens determinísticas estiverem limpas e o nicho não for sensível nem exigir revisão, o post publica com aviso registrado (incluindo a causa). Dado financeiro inventado continua não publicando: valor sem confirmação é detectado sem o modelo e saneado antes.
- **Continua indo para revisão de propósito:** caractere de outro alfabeto persistente (nunca publica), nicho com "Revisar antes de publicar" ou tema sensível, texto com menos de 40% do mínimo, regra central sem fonte (inclusive afirmação problemática no título), saneamento que cortaria mais de ~15% das palavras, link externo não removível, cópia/seleção inválida no modo fontes, data divergente nos metadados e rejeição genérica da auditoria sem frase corrigível.
- **Fontes oficiais de taxas:** Selic meta e juros médios de cartão rotativo/parcelado e consignado vêm das séries oficiais do BCB (SGS), com data e valor lidos na hora; a regra da poupança vem da página do BCB; o total do DAS só é aceito como soma da parcela do INSS da tabela vigente com o acréscimo de ICMS/ISS. Percentual de produto (ex.: "100% do CDI") não é taxa oficial: sem evidência, o texto descreve sem número. Falha de download de uma fonte vira aviso com a causa; só segura o post se o artigo afirmar algo daquele tema sem prova.
- **Exemplo fictício declarado** é isento da checagem de valor sem confirmação (os números são ilustração). Acento inequívoco no título é corrigido antes do SEO; dúvida vira aviso no painel, não trava a fila.
- **Visibilidade:** Saúde do robô lista os pendentes com título, idade e motivo (destaque acima de 24 h). Com `ALERT_WEBHOOK_URL` configurado, o robô avisa quando um post cai em revisão e quando a fila passa de 3 posts ou o mais antigo passa de 48 h (aviso deduplicado por 24 h para a mesma fila). Sem webhook, o aviso fica no log da rodada e em `pipeline_runs`.
- **Reprocessamento automático:** dentro de uma janela livre da cadência, o pendente mais antigo elegível passa por saneamento + reauditoria (1 por rodada, teto de 6 tentativas por 24 h registradas no passo `reprocess` (o teto renova no dia seguinte, para pendente corrigível não esgotar para sempre)). Se publicar, ele é o artigo daquela janela. Nicho com revisão obrigatória/sensível não é publicado pelo reprocessamento.

## Cadência de publicação (2 por dia, 9h e 15h)

Desde 2026-12-17 o robô publica **no máximo 2 artigos por dia, um às 9h e um às 15h** no fuso configurado em Configurações gerais (sem fuso válido, vale America/Sao_Paulo). A trava fica em `src/lib/cadencia.ts` e é conferida em `scripts/generate.ts` **antes** de gerar ou reprocessar qualquer artigo:

- Fora da janela, com a janela já usada ou com o teto do dia atingido, a rodada só faz manutenção leve e encerra — sem gastar cota do Gemini/Cloudflare e sem empurrar a fila, para o nicho mais atrasado continuar sendo o próximo. O auto-encadeamento do workflow não fura a cadência: rodada encadeada fora da janela também para na trava.
- **Horário variável dentro da janela (2026-12-21, pedido do Augusto):** o artigo não sai sempre no mesmo minuto. Cada janela tem um minuto-alvo determinístico por dia+janela entre :03 e :47 (`cadenceTargetMinute` em `src/lib/cadencia.ts`, sem estado no banco: toda rodada do mesmo dia calcula o mesmo alvo). Antes do alvo, a rodada só faz manutenção e o heartbeat dorme até ele, sem gastar cota; depois do alvo, publica normalmente e, se falhar, continua tentando dentro da janela — o alvo nunca faz perder a janela. Exemplos: 21/12 alvos 9h42 e 15h20; 22/12, 9h22 e 15h15; 23/12, 9h08 e 15h29 (horário de Brasília; a publicação real sai alguns minutos depois do alvo, tempo de geração).
- Publicação manual pelo admin não é bloqueada, mas conta no total do dia e ocupa a janela em que caiu.
- Janela perdida não vira compensação: dia com 2 publicados (ou mais, como numa manutenção) não recebe artigo novo; o próximo sai às 9h do dia seguinte.
- A elegibilidade de cada nicho continua sendo a agenda dele ("publicar a cada X dias" + horário); a cadência só decide **quando** o primeiro da fila pode sair. Saúde do robô mostra publicados hoje, próxima janela e próximo nicho, e marca pendente que só espera a janela como "aguardando janela de publicação", separado de revisão.
- **O agendamento do GitHub não é pontual nem garantido:** o evento `schedule` é "melhor esforço" — o GitHub atrasa e, sob carga, descarta rodadas agendadas sem criar execução nem erro (documentado pelo GitHub). Foi o que aconteceu em 18/12/2026 (nenhuma rodada entre 5h09 e 11h56 de Brasília) e em 19/12/2026 (nenhuma rodada depois das 9h, janela perdida até a conferência das 9h40). O cron de 5 em 5 minutos e o auto-encadeamento (até 6 rodadas) só ajudam quando alguma rodada começa; se o GitHub não cria nenhuma, nada roda. Por isso a janela **não depende só do `schedule`**: o workflow mantém um **heartbeat auto-perpétuo dentro do próprio GitHub** — cada rodada, ao terminar (mesmo com falha, via `if: always()`), dorme o tempo calculado por `heartbeatSleepSeconds` (`src/lib/cadencia.ts`, emitido como `heartbeat_sleep_seconds`: até a próxima janela, teto de 10 min por rodada; janela livre sem publicar tenta de novo em 5 min) e despacha a próxima via `workflow_dispatch`, formando uma corrente contínua. O `schedule` de 5 em 5 minutos vira só bootstrap/reserva: se a corrente morrer, a próxima rodada agendada que o GitHub entregar recomeça a corrente. Guarda contra corrente duplicada: antes de despachar, a rodada confere se já existe outra rodada enfileirada do mesmo workflow; se existe, ela não despacha — quem está na fila continua a corrente (o `concurrency: group: generate` serializa as rodadas, então a guarda não tem corrida). Teto de segurança de 2000 elos (~2 semanas); ao atingir, a corrente para de propósito e o `schedule` recomeça. Custo: repositório público, rodadas curtas com sono de no máximo 10 min. Bootstrap depois de editar o workflow: disparar **uma** rodada manual (Actions → Robô de posts (IA) → Run workflow, chain 0) e conferir no log `Heartbeat: próxima rodada em ~Xs` e `Heartbeat: despachando a rodada N`. Corrente viva = sempre existe uma rodada recente ou enfileirada do workflow, e o log de cada uma termina despachando a seguinte. Se o dispatch falhar repetidamente a corrente pode morrer; a conferência pós-janela (9h40/15h40) só avisa, não dispara nada.
- **Cluster da virada (temporário, aprovado em 2026-12-23):** 8 artigos da pauta da virada 2026→2027 em ordem fixa (`scripts/cluster-virada.ts`, mesmo motor `prepararCluster` do cluster de dívidas), um por janela com horário variável, registrados um por vez. Só entra quando o cluster de dívidas não está segurando a sequência; os itens 5 (bets) e 8 (dívida em casal) de dívidas, pendentes fora da sequência, não tomam a janela antes do item aprovado ser tentado na rodada (conserto de 2026-12-26). "Primeiros passos" pode publicar duas vezes no mesmo dia (itens 1 e 2) — teto de 2/dia intacto. Log começa com `📌 CLUSTER VIRADA:`. Número sem fonte oficial só entra com atribuição (salário mínimo de 2027 pelo Decreto 13.219/2026; projeção de INSS rotulada; média de pesquisa atribuída). Quando os 8 publicarem, o log avisa e o gancho deve ser removido.
- **Cluster de dívidas (temporário, aprovado em 2026-12-19):** 8 artigos em ordem fixa entre nichos (`scripts/cluster-dividas.ts`), um por janela, registrados um por vez como subtema mais antigo do nicho da vez. Enquanto o cluster está ativo, o item da vez é tentado primeiro na janela e "Sair das dívidas" pode publicar duas vezes no mesmo dia (itens 3 e 4) — o teto de 2/dia não muda. Log de cada passo começa com `📌 CLUSTER DÍVIDAS:`. Quando os 8 publicarem, o log avisa e o gancho deve ser removido (arquivo, chamada em `scripts/generate.ts` e teste).
- **Nomes dos temas (2026-12-19):** temas renomeados com nomes criativos, slug/URL intactos — Meu canto, minhas contas; Carteira em foco; Dois bolsos, um plano; Família no azul; PJ sem drama; Adeus, dívida; Dinheiro do zero; Bolso sem plateia. Nome de exibição em `src/data/assuntos.ts` e em `niches.name/description` no banco (renomeados por slug em 2026-12-20, gancho temporário já removido).

## Fontes de referência (reescrever artigos de outros blogs)
- No nicho, ligue **"Usar fontes de referência"** e cole as fontes, uma por linha (feed RSS ou endereço do blog/página). Desligando, o nicho volta ao modo normal (ideias em 6 etapas).
- A cada rodada o robô lê até 3 páginas novas, o Gemini escolhe as do mesmo assunto e escreve um artigo novo, sem copiar trechos. Cada página é usada uma única vez. Os links internos das páginas lidas entram na fila (temas relacionados do próprio blog). Taxas, estatísticas, direitos e prazos não são copiados de blogs de referência: só entram com evidência oficial; preço ou dado de blog não comprova vigência.
- As fontes podem estar em português, inglês ou outro idioma: o robô lê no original e escreve o artigo no idioma configurado em **Configurações gerais → Idioma**, traduzindo o texto e mantendo no original apenas nomes próprios, títulos de obras e termos consagrados.
- Vai para revisão quando o nicho está com **"Revisar antes de publicar"** ligado, quando o assunto é marcado como sensível, ou quando alguma barreira dura abaixo encontra problema (ver "Revisão, autocorreção e fila que não trava").
- Trechos de 6 palavras iguais ao original, seleção inválida de fontes, caracteres de outro idioma e texto claramente incompleto (menos de 40% do mínimo) **seguram o artigo para revisão**, mesmo com a revisão automática desligada; o motivo fica no log (`Aguardando revisão: …`, passo `publish` com status de erro para aparecer na Saúde). Número que não aparece nas fontes (inclusive preço repetido do blog) é saneado: a frase sai e o artigo reaudita, em vez de publicar o dado como atual. Título com dois assuntos e texto abaixo de 80% do mínimo viram aviso. A reescrita é tentada até 3 vezes e fica a versão com menos sobreposição.
- A auditoria factual usa apenas o catálogo de fontes oficiais (BCB, INSS, Receita Federal, Câmara etc.), valida disponibilidade e integridade (hash de PDF, trecho/vigência de HTML e série SGS com data/valor), confere valores em centavos quando aplicável e rejeita prova sem correspondência literal, URL fora do catálogo, número ausente, unidade/período divergente ou afirmação financeira sem trecho oficial. Fonte indisponível vira aviso com a causa registrada, não prova de que o fato não existe; só segura o post se ele afirmar algo daquele tema sem prova. **Essa cobertura não é garantia absoluta:** temas fora do catálogo (ex.: estatística de saúde/TDAH, regra de conta conjunta) são tratados removendo a afirmação sem fonte, e afirmações sem marcador determinístico ainda dependem do parecer e da revisão humana quando o nicho pede revisão; não prometa revisão humana que não aconteceu.
- O monitor de fontes (`scripts/monitor-fontes.ts`) acompanha o catálogo dinamicamente: falha se alguma fonte aplicável estiver indisponível ou se nenhuma carregar; não exige um número fixo de documentos.
- Sites que bloqueiam robôs, exigem assinatura ou montam a página só com JavaScript são pulados.
- Sem página nova, o robô confere de novo em 3 h (não conta como falha).
- Riscos: reescrever não elimina direitos autorais, e o Google pode rebaixar sites de conteúdo reescrito em massa. Mantenha "Revisar antes de publicar" e "Citar as fontes" ligados.
- Só funciona no robô automático (o botão de rodar manual do painel mostra um aviso).

## Imagens de capa
- No artigo, a capa é o **fundo do bloco inicial** (migalhas, título, resumo e linha de autoria por cima), ocupando a largura toda da tela, sem margem nas laterais e sem cantos arredondados, com véu escuro para o texto ficar legível sobre qualquer imagem. O crédito continua logo abaixo desse bloco. Artigo sem capa mantém o fundo do tema.
- Por nicho, em **Imagem de capa**: seguir Configurações gerais, nenhuma, banco de fotos gratuito ou IA.
- **Banco gratuito:** cadastre a chave do Pexels ou do Unsplash em Configurações gerais (ou secrets `PEXELS_API_KEY` / `UNSPLASH_ACCESS_KEY`). O crédito do fotógrafo aparece abaixo da capa.
- **Capas ilustradas grátis (Cloudflare Workers AI):** com a chave salva no painel (abaixo), o robô gera a capa de cada artigo novo como ilustração no estilo fixo do Pauta (fundo laranja queimado, formas creme e verde-azulado, contorno preto grosso, grão sutil, sem texto na imagem), recorta para 16:9, sobe para o Storage e grava o crédito **“Ilustração: Pauta”**. Vale para todos os nichos, menos os marcados como **Nenhuma**. A imagem dos blogs originais nunca é copiada: a ilustração nasce da descrição do tema.
- **Fallback (mantido):** sem a chave salva, o comportamento é o de antes (Pexels nos nichos de banco gratuito etc.). Se a Cloudflare falhar, estourar a cota gratuita do dia ou devolver imagem inválida, o robô coloca uma foto do Pexels e o artigo publica normalmente — imagem nunca bloqueia a publicação. O caminho usado (Cloudflare ou fallback Pexels, com o motivo) fica no log do robô e na aba Saúde do robô, passo `cover`, sem mostrar a chave.
- **Troca automática da foto do fallback:** nas rodadas seguintes, com a Cloudflare configurada, a manutenção substitui a capa que ficou com foto do Pexels pela ilustração no estilo do Pauta — artigo sem capa tem prioridade, dentro dos mesmos tetos (até 2 capas por rodada, 20 por dia) e com pausa de 24 h após uma falha. Se a troca falhar de novo, a foto do Pexels permanece (nunca fica sem capa nem troca foto por foto) e tenta-se outro dia. Capa já ilustrada, capa manual ou de outra origem nunca é trocada; nicho marcado como **Nenhuma** fica fora. No log: “capa do Pexels substituída por ilustração”.
- **Sem texto na capa (29/12/2026):** cena com superfície de escrita (prédio/fachada de banco, placa, livro, documento, calendário, tela, cartão, calculadora, moeda com símbolo) faz o FLUX inventar letreiro errado (“BAANK”, “SALK MAW”). O robô troca esses objetos por cena simples de superfície lisa antes do prompt (`cenaSeguraCapa`), repete o anti-texto de forma explícita e, depois de gerar, confere a imagem com o modelo de texto do Gemini (multimodal, mesma chave): texto detectado regenera uma vez com cena genérica segura; persistindo, cai no fallback do Pexels ou mantém a capa atual — nunca publica a capa errada. Erro/cota na conferência não bloqueia (aceita e segue). Geração no máximo do modelo (8 steps) e WebP de qualidade maior com nitidez leve. Capa conhecida com texto errado regenera uma única vez na manutenção (URL `-v2` tira da fila).
- A variável `IMAGE_PROVIDER` (GitHub → Settings → Secrets and variables → Actions → Variables) força `gemini`, `cloudflare` ou `pollinations` (sem chave, sem garantia). Sem ela, Cloudflare configurada vence.

### Como ligar as capas ilustradas (uma vez só)
A chave fica **no banco**, salva pelo painel — do mesmo jeito que as chaves do Pexels/Unsplash. Nunca cole a chave em conversa, print ou arquivo do projeto.
1. Rode o patch `supabase/patches/012-chave-cloudflare-no-banco.sql` no Supabase → SQL Editor (cole tudo → Run). Ele só cria as colunas fechadas da chave; pode rodar mais de uma vez.
2. Crie uma conta gratuita em [cloudflare.com](https://www.cloudflare.com) (não precisa de cartão para o Workers AI gratuito: 10.000 neurons/dia, dezenas de capas por dia).
3. No painel da Cloudflare, abra **Workers AI** e crie um token de API com permissão de Workers AI (em **My Profile → API Tokens → Create Token**, ou pelo atalho “Use REST API” dentro de Workers AI). Copie o token na hora — ele só aparece uma vez.
4. Pegue o **Account ID**: ele aparece no painel da Cloudflare, na página inicial da conta / em Workers & Pages, como uma sequência de letras e números.
5. No blog, abra **Admin → Configurações gerais → Capas ilustradas (Cloudflare Workers AI)**, cole o Account ID e o token nos dois campos e clique em **Salvar chaves**. Recarregando a página, os campos voltam preenchidos e mascarados (bolinhas), igual à chave do Pexels.
6. Pronto: na próxima rodada, o log mostra “capas ilustradas via Cloudflare Workers AI (chave do banco)” e o primeiro artigo novo já sai com ilustração. Para conferir: abra o artigo e veja o crédito “Ilustração: Pauta” abaixo da capa; se vier foto do Pexels, o motivo do fallback está no log da rodada e na Saúde do robô. (Não há botão de teste no painel: a API da Cloudflare não aceita chamada direto do navegador.)
7. Para desligar, apague os dois campos no painel e salve (ou crie a variável `IMAGE_PROVIDER` com outro valor): o robô volta ao comportamento anterior sozinho.
8. Alternativa opcional, só para quem preferir: os secrets `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_AI_TOKEN` do GitHub continuam aceitos como fallback quando o banco está vazio. Com a chave salva no painel, ela vence o secret.

- **Velocidade da página do artigo:** o HTML pré-renderizado carrega só os candidatos de "Leia também" que o ranking usa (mesmo nicho + mesma tag + recentes), os comentários (código e consulta) só entram quando a seção se aproxima da tela, a fonte do corpo não compete com a capa no carregamento inicial e capas novas sobem em WebP. Não volte a carregar dezenas de posts no loader do artigo nem a pré-carregar a Newsreader: isso inchava a página e atrasava a primeira pintura.
- **Excluir nicho** apaga também todos os posts dele (com comentários, avaliações e visitas). Não há como desfazer.

## Performance (carregamento em partes)

- A página abre pelo cabeçalho e pelo hero: só a capa acima da dobra (guia em destaque na home, capa do artigo) carrega com prioridade; as demais capas são `loading="lazy"` com tamanhos responsivos.
- Seções abaixo da dobra da home e o rodapé usam `content-visibility: auto` (`.secao-abaixo` em `src/styles.css`): o navegador só renderiza cada parte quando ela se aproxima da tela. O HTML continua completo para o Google.
- O cliente Supabase não entra no carregamento inicial das páginas públicas (dados já vêm pré-renderizados): ele é baixado sob demanda na primeira consulta real — navegação, busca, comentários ou envio da visita (`src/lib/supabase-lazy.ts`). Não importe `@/lib/supabase` estaticamente em código público novo.
- Listas usam colunas leves de cartão (`CARD_COLS` em `src/lib/api.ts`), sem meta/autor/hero_facts serializados; a home carrega 30 artigos recentes + guia/indicações por slug, não 60.
- Medido em 19/12/2026 (gzip): home HTML 34,0 → 26,1 KB e JS+CSS inicial 247 → 191 KB; artigo JS+CSS 300 → 243 KB.
- **Navegação instantânea (19/12/2026, noite):** o gargalo dos "2 segundos" ao abrir um artigo era o clique SPA esperar chunk + consultas ao Supabase, sem nenhum preload de rota. Agora: `defaultPreload: "intent"` no roteador (hover/toque pré-carrega), prefetch ocioso dos até 8 artigos visíveis/logo abaixo da dobra (`src/lib/prefetch.ts`, respeita economia de dados e 2G, nunca admin), Speculation Rules de prerender moderado para links internos, e service worker leve (`public/sw.js`): HTML sempre rede-primeiro (artigo novo nunca fica velho; cache só offline), assets com hash cache-primeiro, capas stale-while-revalidate. Capa do topo do artigo no celular usa a miniatura WebP leve. Primeira visita fria continua limitada pelo TTFB do GitHub Pages (medido 260 ms–1 s); clique interno com prefetch abre da memória. Para TTFB de borda seria preciso CDN própria (ex.: Cloudflare) na frente do Pages — decisão do Augusto, nada configurado.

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
- Enviar `https://pautablog.com.br/sitemap.xml` no Google Search Console (Sitemaps). O `robots.txt` da raiz também aponta o sitemap, mas o envio no Search Console continua necessário para acompanhar cobertura e erros.
- Pedir indexação de artigos importantes em "Inspeção de URL" no Search Console e registrar a linha de base; indexação e cliques não são garantidos pelo envio.

## Links internos (Fase 3)

- No fim de cada artigo, o site sugere até três artigos por tags em comum, nicho e data; não repete os artigos que já aparecem na lateral.
- A navegação **Artigo anterior / Próximo artigo** segue a data de publicação e fica dentro do mesmo nicho.
- A página de cada nicho reúne sua descrição e as tags mais usadas, com a quantidade de artigos em cada tag.
- Links internos escritos no Markdown recebem a base do site (`withBase()`) e não levam `nofollow`; links externos continuam com `noopener noreferrer nofollow`. O robô remove links para `/post/` ou `/nicho/` inexistentes antes de salvar.
- Antes de publicar, o verificador **bloqueia** se algum artigo publicado não tiver link interno de saída dentro de `<main>` no corpo do HTML, se houver link interno ou âncora quebrada, canonical ausente/duplicado/divergente, H1 faltando ou repetido, noindex no sitemap ou feed com contagem, link ou artigo divergente. Não há mais aviso de link interno que apenas deixa passar.
- O sitemap só lista slug real do banco (inválido/repetido derruba o build) e toda página dele nasce no prerender, sem depender de link alcançável; marcador interno em comentário HTML no corpo reprova a publicação e nunca renderiza ao leitor. Dado de destaque é número real do artigo/método — exemplo fictício, simulação ou recomendação não entra no bloco "O tema em números".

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

**Dados na head ("O tema em números").** Padrão do Augusto (2026-12-19): sempre 3 dados. O prompt exige exatamente 3 números literais do próprio texto (com unidade e label; ano sozinho não é dado), os destaques entram na auditoria factual (campo 5) e `completarHeroFacts` completa o que faltar extraindo do texto (modelo validado por `normalizeFacts` + extração determinística), sem inventar número. Se a extração não fechar os 3, o robô reforça o próprio artigo (`reforcarTresDados`): pede ao modelo um trecho prático curto para inserir no texto sustentando o dado que falta (exemplo fictício declarado com conta conferível, prazo/regra prática de decisão; nunca taxa/regra oficial sem fonte), reaudita o artigo inteiro e só aceita se não surgir bloqueio novo. Pendente só por falta do 3º dado passa pelo mesmo reforço no reprocessamento automático. Só vai para revisão por dados se nem o reforço sustentar os 3 — foi o travamento de 2026-12-20 (item 3 do cluster com 2 dados pausou a sequência). Item do cluster preso em revisão após 2 tentativas automáticas ou 48 h não trava a sequência (era 6 até 2026-12-21, quando o item 5, das bets, queimou a janela das 9h em reprocessamentos e o item 6 só saiu às 9h58): o próximo item segue, sem publicar o pendente incompleto (ele continua visível na Saúde do robô). Artigos antigos com menos de 3 são completados em lotes pelo gancho temporário `scripts/completar-fatos.ts` (remover quando o log disser que não resta nenhum).

**Anti-molde e enriquecimento dos fracos (2026-12-21).** A revisão comparativa dos 48 artigos mostrou a assinatura de IA em massa: todos com FAQ, ~10 subtítulos em pergunta, uma tabela e resumo começando com "Descubra/Aprenda" em 39/48. O prompt agora traz regras anti-molde (`ANTI_MOLDE_RULES` em `src/lib/pipeline-core.ts`): estrutura do nicho é cardápio, não esqueleto; FAQ e tabela só quando o tema pede; no máximo metade dos subtítulos em pergunta; resumo/abertura sem fórmula; comprimento conforme o tema; exemplo específico do público do nicho; clichê e fecho motivacional proibidos. A validação determinística `problemasDeMolde` registra os sinais no histórico do artigo e título sem acento detectável bloqueia a publicação. Os 8 artigos mais fracos de 10–13/12 foram enriquecidos (trecho autoral com exemplo fictício declarado e conta conferível, título acentuado, 3 dados reais, reauditoria comparativa sem bloqueio novo) e o gancho temporário `scripts/enriquecer-fracos.ts` foi removido em 2026-12-21. Dois blocos de dados que reaproveitaram número antigo fraco (sem-planilhas e dívidas caras/baratas) são refeitos pelo ajuste pontual em `scripts/completar-fatos.ts` (`AJUSTES_DADOS_FRACOS`), só com números do trecho enriquecido, validados no texto publicado e de forma idempotente.

**Anti-molde 2.0 (2026-12-22).** Os 2 primeiros artigos do anti-molde 1.0 (itens 6 e 7 do cluster, 21/12) trocaram de molde: sem subtítulos no corpo (só o FAQ), tabela nos dois, ciclo repetido mecanismo → exemplo fictício → consequência, descrição abrindo com "Aprenda", referências oficiais sem relação com o tema (INSS/DAS do MEI no artigo de supermercado) e erro publicado "Complete com idosas semanais" (era "idas semanais"). Correções: subtítulos h2 voltam como estrutura normal (4 a 6, maioria declarativa, pergunta só ocasional; menos de 3 h2 pede reescrita uma vez e, persistindo, segura para revisão — `estruturaBloqueante`); teto do ciclo (exemplo fictício no máximo em 2 trechos, aberturas de parágrafo variadas, detectado em `problemasDeMolde`); descrição/meta nunca abre com Descubra/Aprenda/Confira/Veja como (`metaSemFormula` substitui pelo resumo limpo); referências oficiais só das fontes realmente usadas/comprovadas na auditoria ou citadas no texto (`fontesRealmenteUsadas`, URLs da comprovação em `ResultadoAuditoria.fontesUsadas`) — fonte só consultada por casar com o tema não entra na bibliografia nem em `source_urls`; revisão de palavra trocada (`corrigirPalavrasTrocadas` corrige o inequívoco, `errosDePalavraTrocada` + auditoria seguram o resto para revisão, nunca publica com o erro). O artigo do supermercado (`como-economizar-no-supermercado`) é corrigido de forma determinística e idempotente pelo gancho em `scripts/completar-fatos.ts` (`corrigirArtigoSupermercado`, log 📌 CORREÇÃO): "idas semanais", meta sem fórmula e referências sem relação removidas, slug intacto.

**Checagens automáticas de estrutura (viram aviso no log, não bloqueiam quando a revisão está desligada):**
- no mínimo **4 seções `h2`**, com subtítulo em forma de pergunta ou afirmação que alguém pesquisaria ("Em qual episódio…", "Quem é mais forte…"); títulos genéricos como "Introdução", "Conclusão" e "Saiba mais" são proibidos e a estrutura pede de 6 a 8;
- **pelo menos uma lista ou tabela**; comparações com 3 ou mais personagens/jutsus/arcos exigem tabela (bloco `table`, primeira linha é o cabeçalho);
- **3 a 5 links internos** distribuídos no corpo, mais um link para a página do assunto (`/nicho/<slug>`) no último bloco. Antes o robô não recebia a lista de artigos publicados e nenhum post tinha link no corpo.
- Regras que falharem aparecem no histórico como `estrutura: poucas seções`, `estrutura: sem lista nem tabela` ou `estrutura: poucos links internos`.

## Imagens das fontes (modo Fontes de referência)

- A opção **Imagem de capa** do nicho manda em tudo: **Seguir Configurações gerais** usa a imagem da página original (comportamento clássico do modo fontes); **Banco de fotos gratuito** usa Pexels/Unsplash e troca, uma única vez, a capa antiga vinda da fonte (crédito `Imagem: ...`); **Gerada por IA** deixa a capa para a IA (Cloudflare ilustrada quando a chave está salva no painel, senão Gemini); **Nenhuma** usa a capa de cores. Com banco ou IA, o miolo do artigo também não puxa imagens do outro blog. A decisão fica em `scripts/image-policy.ts`.
- Fontes oficiais (`.gov.br`, `.leg.br`, `.jus.br`, `.mp.br`, `.mil.br` etc.) podem ser citadas como prova, mas **nunca viram capa nem imagem do corpo**: `editorialSourceUrls` filtra todas as URLs oficiais antes de escolher imagem em `scripts/source-covers.ts` e `scripts/inline-images.ts`, inclusive quando `source_urls` mistura blogs de referência e referências oficiais.
- Só páginas de artigo entram na fila: listas de categoria, tag, autor e busca servem apenas para descobrir links (antes, o menu de uma categoria podia ser "reescrito" como se fosse artigo).
- Ao ler a página, o robô escolhe a imagem pela nota de cada `img` + `og:image`: ganha a que tem o nome do assunto no arquivo ou no `alt`, e vale mais ainda quando o nome aparece nas 3 primeiras palavras do título (quem o artigo cita, ex.: "Sasuke…"). Miniatura de YouTube (maxresdefault) e logotipo perdem pontos. Com isso a capa mostra o personagem, não um conceito ou um cosplay.
- No modo automático, a capa vem sempre da **fonte principal** (`source_urls[0]`), nunca de uma fonte secundária: é o texto que definiu o título e o personagem.
- O artigo reescrito recebe essa imagem como capa: é baixada na **maior versão disponível** (o robô tenta o arquivo original sem o sufixo de tamanho, tipo `foto-740x400.jpg` → `foto.jpg`), gravada em **JPEG de até 2048 px, qualidade 92 e cor completa (4:4:4)** — que não lava os vermelhos do Sharingan nem borra as bordas — mais a miniatura **WebP de 960 px**. O crédito `Imagem: dominio` aparece abaixo da capa, no Storage `post-images`.
- O site entrega as duas versões (`srcSet`): o cartão baixa a miniatura de 960 px e o topo do artigo pede o arquivo grande na tela retina — antes era a mesma imagem em todo lugar, e o navegador esticava a pequena. Toda troca de qualidade usa um caminho novo (`-hd`), porque o Storage guarda a versão antiga por 1 ano.
- Quando a fonte só tem imagem pequena (menos de 1280 px), a capa é ampliada com Lanczos e uma nitidez leve: o topo do artigo é largo e a miniatura esticada ficava borrada.
- Capas antigas de fonte feitas em resolução baixa são refeitas uma vez, automaticamente, e o passo fica registrado como "capa em alta definição".
- No modo automático, sem imagem na fonte o artigo segue para o banco gratuito (Pexels/Unsplash) ou para a IA, conforme a configuração do nicho.
- Até 8 capas de fonte por rodada (`maxPerRun: 8` em `scripts/generate.ts`); depois de uma falha, o mesmo artigo não é tentado de novo por 24 h (aba Saúde do robô).
- O `robots.txt` é lido com curinga de verdade: `Disallow: /category/*/page/` bloqueia só a paginação, não a categoria usada como fonte.
- Os links de cada fonte saem do corpo da página (não do menu), só da mesma área editorial da fonte (`/anime/...` não puxa `/games/`) e só do tema quando ele rende links suficientes; contato, sobre e páginas parecidas ficam de fora.
- A reescrita é tentada até 3 vezes e fica a versão com menor sobreposição ao original; nomes próprios e fatos com nome não contam como cópia. Se após as tentativas a sobreposição continuar acima de 6% (ou o texto ficar abaixo de 80% do mínimo), o artigo vai para revisão com o motivo no log, mesmo com a revisão automática desligada.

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

Os arquivos ficam em `public/`: `favicon.ico` (16 a 256 px), `icon-32.png`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (180 px, com fundo creme porque o iOS pinta de preto o que for transparente), `logo-mark.png` (240 px, usado no cabeçalho e no rodapé) e `og-pauta.png` (1200×630, imagem de compartilhamento antiga) e `og-pauta-v2.png` (1200×630, imagem padrão atual: pauta. com ponto laranja da marca, sem linha cinza; escrita na saída do build a partir de `scripts/og-image-data.ts`, e `seoHead` troca a URL antiga pela v2 para furar cache de preview).

O `head` declara os ícones e o `site.webmanifest` em `src/routes/__root.tsx`. A imagem de compartilhamento padrão é `site_settings.og_image_url`; cada artigo usa a própria capa quando existe.

Para trocar a marca, exporte o PNG com fundo transparente, gere os tamanhos e substitua os arquivos em `public/`. Manter os mesmos nomes evita mexer no código.

## Design de leitura (dez/2026)

O site segue o MVP de leitura aprovado, com a header reorganizada
(dez/2026) só na disposição dos elementos: navegação Início · Casa ·
Mente · Bolso · Comece por aqui · Assuntos · Artigos · Sobre no topo,
agrupada e centralizada com respiro entre os itens, sem divisórias
verticais; data por extenso à esquerda,
"pauta." centralizado com o lema discreto abaixo e tema + busca em gaveta
agrupados à direita; abaixo, segmentado centralizado **Ler · Comece por
aqui · Salvos** (com contador), ativo conforme a rota. Não há captura de e-mail nem
página de assinatura — a conversão é a leitura: guia em destaque na home,
seção **Comece por aqui** logo abaixo no fluxo normal da página (a
ilustração full-bleed `hero-home.webp` saiu da home em dez/2026; o arquivo
continua em `public/`, sem uso, caso queiram voltar atrás),
quiz "Não sabe por onde começar?", página **Comece por aqui** (`/comecar`),
Laranja vivo por tema (28/12, decisão do dono após amostras): **A `#cf4306`
no tema claro, C `#e8590c` no tema escuro**, valendo para eyebrow, link,
ativo, rodapé, ponto do logo, foco e botão — sem o laranja claro antigo
(`#ffa26b`). Contrastes medidos: texto pequeno 4,41:1 no claro e 5,25:1
no escuro; texto branco no botão 4,71:1 no claro e **3,58:1 no escuro
(abaixo de AA, custo declarado)**. Hover de botão: `#b23a05` no claro,
`#d9480f` no escuro. Exceção: o negrito do callout usa o tom A fixo,
porque o fundo do callout é claro nos dois temas.
trilha "Leia nesta ordem" em cada assunto e "Continue lendo" no fim do
artigo.

Os salvos ficam só no navegador do leitor (`localStorage`, chave
`pauta:salvo:<slug>`, dono único em `src/lib/salvos.ts`): não vão para o
banco, não sincronizam entre aparelhos e somem se o leitor limpar os dados
do navegador. O arquivo (`/arquivo`) aceita busca por termos sem acento
(`?q=`), filtro por assunto, filtro de salvos e ordenação; a gaveta de
busca da header cai nele já filtrado. A gaveta de busca (v2, dez/2026) é
extensão da header: mesmo fundo e filete, rótulo no eyebrow do site, campo
44px/16px com borda fina e chips no material do segmentado alinhados à
esquerda; bloco no fluxo abaixo do segmentado, sem sobrepor a página.
Comentários continuam no Supabase
pela função `add_comment`.

## Links internos e prerender

Link interno trocado no corpo de um artigo (slug de artigo embaixo de
`/nicho/`, ou assunto embaixo de `/post/`) é corrigido na leitura
(`src/lib/internal-links.ts`, aplicado em `fetchPost`) e não vira 404 no
site. Como segunda proteção, o prerender do build estático ignora com aviso
no log rota `/post/<slug>` ou `/nicho/<slug>` que não exista no banco, em
vez de derrubar a publicação inteira por um link velho; página conhecida
que falhar continua derrubando o build.

## URL canônica e acentuação (Search Console, 19/12/2026)

A URL pública de artigo e assunto termina em barra (`/post/<slug>/`): é a
forma do canonical, do sitemap, dos feeds (link e guid), dos links do
roteador e — desde 19/12/2026 — também dos links internos do corpo do
artigo, corrigidos na leitura e na geração. Antes, link de conteúdo sem
barra fazia o Google registrar a mesma página dos dois jeitos e dividir as
impressões (artigo da contraproposta: 9 sem barra + 5 com barra, posição
~6,5, zero clique em 29 impressões no período — amostra de site novo, não
queda). Não gere link interno sem barra final.

Título, resumo, meta descrição, alt da capa e âncoras internas passam pela
correção determinística de acentos inequívocos (`corrigirAcentos` /
`corrigirAcentosConteudo` em `src/lib/pipeline-core.ts`, aplicada na geração
e na leitura pública em `src/lib/api.ts`), incluindo as terminações
-ção/-são/-ência/-ância. Foi ela que faltou para "oscilacao" ir ao ar no
título de 18/12/2026; em 19/12, 16 dos 44 títulos publicados estavam sem
acento. A correção é só de exibição para os artigos antigos — o banco não é
reescrito — e nunca toca em URL/slug nem código.

Desde 02/01/2027 a correção e a trava valem para todos os campos do artigo
novo — título, resumo, meta, corpo, tags e destaques (`hero_facts`
value/label/source): o saneamento acentua todos de uma vez e o que sobra
detectável (dicionário ou família suspeita, incl. `-ável/-ível`)
segura para reparo. Foi o buraco que deixou "ate trinta por cento da renda
liquida" e "patrimonio" chegarem à meta; "liquida" só acentua como
adjetivo financeiro ("renda líquida"), nunca como verbo.

## Preparação para o Google AdSense (dez/2026)

- Páginas institucionais no ar e no rodapé: `/sobre/`, `/contato/`, `/privacidade/` (cookies,
  AdSense/terceiros, LGPD) e `/termos/` (conteúdo educacional, IA com revisão). Todas no
  sitemap e no prerender.
- Contato: `pauta.blog.suporte@gmail.com`, em `blogConfig.contato.email`
  (`src/data/blog.config.ts`) e na política de privacidade.
- `public/ads.txt` existe como estrutura com instruções; ao criar a conta AdSense, trocar o
  comentário pela linha oficial com o publisher ID do dono (Sites → ads.txt no painel).
- Banner de consentimento (`ConsentBanner`) guarda aceitar/recusar em
  `pauta-consentimento-cookies` no navegador; quando o código de anúncios entrar, só
  personalizar com "aceito".
- Aplicação: criar conta em adsense.google.com com o domínio pautablog.com.br, colar o código
  de verificação que o painel fornecer, aguardar a análise (dias a 2–4 semanas) e só então
  ativar anúncios e a linha do ads.txt.

**Travas dos defeitos de 2026-12-22 (2026-12-23).** Os artigos do chat do banco e do TDAH publicaram com defeitos cuja causa raiz foi investigada e consertada no código, com teste de regressão usando a redação real (`scripts/tests/defeitos-22dez.check.ts`): abertura com palavra de uma letra ("O boleto...") cola na capitular do CSS e lê "Oboleto" — `errosMecanicos` reprova abertura assim, palavra colada literal, pontuação sem espaço e âncora de link solta no fim da frase (link interno precisa de frase que o governe); promessa contável do título ("5 passos") é conferida contra os itens listados (`promessaContavel`); dado de destaque precisa de proveniência no corpo do próprio artigo, fora de âncora de link — foi assim que "5 passos" do artigo irmão entrou no bloco do TDAH —, com rótulo completo (`rotuloCompleto`, nunca corte seco em 90 caracteres), exemplo/cena imaginada só com o rótulo declarando o exemplo e nunca como média (`problemaDoFato`/`problemasDeFatos`, extração determinística pula cena imaginada); resumo também sem fórmula "Descubra/Aprenda" (`metaSemFormula` no excerpt, não só na meta); esqueleto idêntico ao artigo anterior (sequência abertura/subtítulos/tabela/exemplo/passos/FAQ/fecho, `esqueletoArtigo`/`mesmoEsqueleto`) pede reescrita uma vez e, persistindo, segura para revisão. Pendente antigo não fica preso pelas travas novas: no reprocessamento elas viram aviso. Os dois artigos publicados são corrigidos de forma determinística e idempotente em `scripts/completar-fatos.ts` (`corrigirArtigos22Dez`, log 📌 CORREÇÃO, slugs intactos, bloco de 3 dados do próprio artigo).

**Travas dos defeitos de 2026-12-23 (escala 6x1).** O item 1 do cluster da virada publicou com quatro defeitos cuja causa raiz foi consertada no código, com regressão da redação real (`scripts/tests/defeitos-23dez.check.ts`): (1) frase de bastidor do briefing vazou ("conforme decisão do STF..., com atribuição") porque fato e instrução editorial moravam no mesmo campo e nada procurava bastidor no texto final — `frasesDeBastidor` reprova "com atribuição", "risco editorial", "ângulo/título aprovado", "links internos obrigatórios" e afins (reescreve uma vez, persistindo segura para revisão; bloqueia também no reprocessamento) e os briefings do cluster foram reescritos sem expressão vazável; (2) avisos de saneamento fora de tema empilhados (DAS/salário mínimo e dívida/juros disparado por "cartão de ponto") — gatilhos precisos ("cartão" sozinho não dispara, "salário mínimo" não puxa DAS), no máximo um aviso, revalidado contra o texto final e removido se fora de tema (`avisosForaDeTema` bloqueia o que restar); (3) EC 141/2026 e STF citados sem bibliografia — `citacaoLegalSemFontes` exige seção de fontes oficiais com link externo quando o texto cita lei/emenda/decreto/decisão, e o catálogo ganhou Planalto (EC 141/2026) e STF (transição 5x2) como evidências oficiais; (4) exemplo fictício com divisão sem resultado (R$ 1.621 ÷ 220/210 sem R$ 7,37 → R$ 7,72) — `exemploSemConta` reprova. O artigo publicado é corrigido de forma determinística e idempotente em `scripts/completar-fatos.ts` (`corrigirArtigoEscala6x1`, log 📌 CORREÇÃO, slug intacto, reauditoria das quatro travas antes de gravar).

## Plano de SEO (2026-12-23)

- **Sitemap enxuto**: só home, arquivo, assuntos, comecar, institucionais, 8 nichos e
  artigos. Tags e paginação do arquivo saíram (listagem duplicada, ~40% das URLs);
  páginas de tag seguem navegáveis com `noindex,follow`.
- **lastmod honesto**: sitemap e feeds usam a data de publicação. `updated_at` era
  tocado por manutenção e não prova mudança de conteúdo; `dateModified`/"Atualizado
  em" saíram do artigo. O patch `013-updated-at-so-conteudo.sql` limita o gatilho a
  título/conteúdo/resumo/meta/slug/status — rodar no Supabase depois deste código.
- **Meta sem fórmula no estoque**: leitura pública limpa "Descubra/Aprenda/Confira"
  de meta e resumo (`limparFormulaDescricao`/`metaExibicao` em `src/lib/seo-rules.ts`)
  e a manutenção grava a versão limpa no banco em lotes (log 📌 META).
- **Pilar por tema**: intro editorial de 300–400 palavras visível na página do nicho
  (`descricao_longa` em `src/data/assuntos.ts`) + trilha "Leia nesta ordem".
- **Links internos**: manutenção acrescenta "Continue por aqui" com 2 páginas-alvo +
  pilar do tema nos artigos antigos, em lotes e idempotente (log 📌 LINKS).
- **Anti-canibalização**: títulos diferenciados na exibição para TDAH, pró-labore,
  reserva e casamento (`TITULOS_DIFERENCIADOS`), slugs intactos.

## Travas dos defeitos de 2026-12-23/24 (2026-12-26)

Material escolar (23/12) e body doubling (24/12) escaparam das travas de
23/12; causas provadas no código e consertadas na origem, com regressão da
redação real (`scripts/tests/defeitos-24dez.check.ts`):

- **Aviso do DAS disparado pela palavra "das":** o gatilho era
  `/\bDAS\b/i`, que casa com "gestão **das** suas contas", e a revalidação
  usava o mesmo regex, então o aviso se considerava "no tema". Sigla
  DAS/MEI agora só em maiúsculas (sem flag `i`) no aviso, no saneamento de
  valor oficial, no tema da fonte do DAS e nos motivos editoriais. Valor
  perto de "das contas de R$ …" não é mais apagado.
- **Lei citada como "de 2013":** `citacaoLegalSemFontes` exigia
  "Lei 12.886/2013"; o artigo escreveu "Lei 12.886 de 2013" e passou. O
  padrão aceita "de YYYY" e data por extenso (lei, decreto, MP). Catálogo
  ganhou Planalto (Decreto 13.219/2026, salário mínimo de 2027) e
  Presidência (Lei 12.886/2013).
- **Tabela vazia, placeholder e exemplo fantasma:** `tabelaSemLinhas`
  reprova cabeçalho sem linhas e "Deslize a tabela" sem tabela;
  `placeholderDeFonte` reprova "Fontes consultadas: Referência 1" (o modo
  fontes gerava `[Referência N](url)`; agora rotula com título/hostname);
  `exemploPendente` reprova "esse exemplo do Rio demonstra" sem o exemplo
  antes no texto. Todos em `errosMecanicos` e bloqueantes no
  reprocessamento.
- **Palavra repetida e verbo acentuado:** repetição exatamente dupla
  ("cada item item por item", "de de") reprova em
  `errosDePalavraTrocada`; `corrigirAcentos` não acentua mais o imperativo
  "Divida o pagamento" como substantivo, e o dicionário ganhou
  vitória(s)/começar/silêncio. Palavra conhecida sem acento no corpo
  reprova em `errosMecanicos`.
- **Sem subtítulos pelo reprocessamento:** pendente recente (gerado a
  partir de 2026-12-22) não publica com estrutura/defeito mecânico
  rebaixado a aviso — era esse o caminho dos dois artigos sem h2. Antes,
  `repararEstruturaPendente` pede só os subtítulos ao modelo e valida
  deterministicamente (sem número/link novo, comprimento preservado);
  abertura "O/A …" vira "Um/Uma …". Pendente anterior ao anti-molde 2.0
  mantém aviso para não virar prisão perpétua.
- **Janela consumida sem publicar:** geração que cai em revisão não fecha
  mais a janela na rodada (segue para o próximo nicho; no cluster, a
  próxima rodada reprocessa e destrava em 2 tentativas). Com cluster
  ativo, pendente antigo fora da sequência não reprocessa antes do item
  aprovado — ele ocupava a janela e o item nunca gerava (24–25/12).
  Tentativas do cluster são contadas por post (`like 'post <id>:%'`),
  não varrendo os últimos 500 logs.
- **Correções dos publicados:** escala 6x1 (a correção anterior voltava
  `null` em silêncio pela abertura "O aviso…", que a reauditoria reprova),
  material escolar e body doubling são corrigidos de forma determinística
  e idempotente em `scripts/completar-fatos.ts` (log 📌 CORREÇÃO, slugs
  intactos, reauditoria completa; se não aplicar, o log diz por quê).
  Briefing do item 2 da virada atualizado: Decreto 13.219/2026 já saiu.

## Maximização de busca (2026-12-26, preparado)

Captura do Search Console: 0 cliques, 65 impressões, posição média 15,4
(~13–24/12). Impressões subiram da base 15–21/12 (51, posição 9,0); a
média piora quando consulta nova entra longe (50–90), sem que as páginas
antigas tenham caído — medir por consulta/página em janelas de 7/28 dias.

- **Meta sem isca em qualquer posição**: a limpeza de 23/12 só olhava a
  abertura; o estoque seguiu com "Descubra o passo a passo… Clique e
  confira!" no meio/fim da meta. `limparMetaBusca` (leitura pública) e
  `metaSemFormula` (robô) removem a frase de isca inteira e mantêm a
  frase informativa ("Veja quanto custa nas alíquotas de 11% e 20%" fica).
  Metas curadas para as páginas com impressão/sem clique e títulos
  curados para os longos/genéricos (`TITULOS_DIFERENCIADOS`/
  `METAS_CORRIGIDAS`), slugs intactos; vencedores (INSS, contraproposta)
  não foram mexidos.
- **Hubs buscáveis**: página de tema tinha só o nome criativo no título
  ("Carteira em foco") e meta curta. `titulo_seo`/`descricao_seo` em
  `src/data/assuntos.ts` juntam nome + expressão da consulta; o h1
  continua o nome do tema. Schema `CollectionPage` + `ItemList` (trilha)
  + `BreadcrumbList` no nicho, `CollectionPage` em /assuntos, `AboutPage`
  em /sobre com descrição honesta (fontes oficiais, IA transparente).
- **Entidade**: `WebSite`/`Organization` com `@id` e `alternateName`
  "Pauta Blog" (consulta de marca real); artigo com `isPartOf` e publisher
  `@id`, sem `dateModified` (manutenção em lote toca `updated_at` em
  dezenas de artigos no mesmo dia — frescor em massa é desonesto).
- **Descoberta**: `/ferramentas/` e autores ativos entram no sitemap e
  Ferramentas ganha link no menu/rodapé; paginação do arquivo vira
  `noindex,follow`; `robots.txt` não bloqueia mais `/busca` (o Google
  precisa rastrear para ler o `noindex`); bug da meta da edição de
  lançamento corrigido em `api.ts`; feed usa a meta real.
- **Links internos**: segunda passada idempotente liga os alvos da virada
  (escala 6x1, material escolar, supermercado) dos artigos vizinhos que
  já tinham o bloco de 23/12, sem duplicar o título.
- **Robô**: prompt de SEO proíbe isca em qualquer posição da meta;
  `problemasDeMolde` avisa título >65 caracteres, meta <110 e meta com
  isca. Cadência, 3 dados e anti-molde intactos; sem captura de e-mail.

## Janela livre não fica vazia em silêncio (2026-12-26, preparado)

- Defeito provado pelos logs de 26/12: janela das 9h livre (0/2), reservada ao item 5/8 da virada (IR até R$ 5 mil), cujo nicho (Carteira em foco) está em modo fontes — que ignora a fila de subtemas. O item reservado nem era tentado: o robô só checava as fontes, logava "Nenhuma página nova nas fontes deste nicho. Confere de novo em 3 h", dormia 300 s e repetiu ~35 execuções verdes das 9h03 às 12h51 de Brasília sem publicar nem consumir a janela; os outros 7 nichos vencidos nunca entravam. Causas no código: fila da janela só com o nicho do cluster; destrave contando só post já gerado em revisão; geração que falha antes de criar o post (cota/erro/sem chave/modo fontes sem página nova), reprocesso que pula o pendente ou falha com exceção não contava tentativa nem caía para outro candidato; nicho do cluster gerava pelo subtema mais antigo, não pelo item aprovado. Pendentes antigos também não avançavam (salário mínimo 8 tentativas/69 h, MEI 8/51 h, dívidas 5/8 24/124 h e 8/8 14/99 h) e o FATOS re-completava os mesmos 2 artigos toda rodada pedindo rebuild sem persistir.
- Conserto: item do cluster gera pelo subtema exato (`runNiche` com `subtopicId`), furando o modo fontes do nicho para o item aprovado; qualquer desfecho sem publicar registra a tentativa em `pipeline_runs` (passo `cluster`, com motivo) e cai, na mesma rodada, para o próximo item do cluster (máx. 2 itens por rodada), depois para pendente antigo e para os outros nichos vencidos, até alguém publicar dentro da cadência — sem publicar incompleto e sem furar 2/dia/horário variável. Item que não publicou volta a ser prioridade na rodada seguinte. Manutenção de fatos antigos roda fora da janela livre ou depois da tentativa de publicação, para não consumir o orçamento da geração.
- Se mesmo assim nada publicar, o motivo fica visível: log `⚠️ Janela das Nh livre e nada publicou nesta rodada. Motivos: ...`, `last_result` na Saúde do robô e alerta deduplicado por janela em `pipeline_runs` (passo `alert`, chave `janela-livre-sem-publicar:<data>:<janela>h`) + webhook se configurado. O heartbeat tenta de novo em ~5 min. Nenhuma rotina do Muse dispara o robô.
- Pendente antigo tem caminho real de saída: da 3ª tentativa de reprocessamento em diante, se ainda houver bloqueio (auditoria, estrutura, mecânico ou falta de 3 dados), o artigo é reescrito corrigindo o motivo e reauditado por inteiro (slug/título intactos, sem publicar incompleto); com 6+ tentativas sem publicar, alerta deduplicado `pendente-preso:<slug>` com o motivo pede olho humano. FATOS idempotente de verdade: contadores separados de correções e fatos, só grava/conta quando os 3 dados sobrevivem à revalidação e diferem do banco, e `restantes` conta só fatos.
- Regressão: `scripts/tests/janela-livre.check.ts` (cota no item 2, subtema exato, pendente com cota no reprocesso, nicho sem chave, tudo falhando com alerta único por janela, impasse exato do item 5 em modo fontes, pendente preso reescrito e publicado, FATOS sem re-completar na segunda rodada).

**Reserva real da janela e travas de 2026-12-28 (preparado, aguardando cartão).** O conserto de 26/12 caía para tema livre na mesma rodada em que o item do cluster não publicava: o substituto fechava a janela, o item voltava na janela seguinte e a sequência nunca avançava (27/12 fechou 2/2 fora do cluster — dopamina 11h e consignado 17h03 de Brasília; salário mínimo/MEI/IR seguem fora). Agora tema livre e pendente antigo só preenchem depois da reserva do cluster: 90 min de janela aberta ou 4 tentativas de cluster registradas nela (`podePreencherJanela`, `src/lib/cadencia.ts`); cota/sem chave/nicho aguardando libera na hora. Reserva expirada, o preenchimento vai primeiro na rodada e o nicho forçado do cluster (next_run_at em 2020) vai por último na fila de preenchimento. Pendente do cluster destrava em 3 tentativas (antes 2), para chegar à reescrita da 3ª tentativa antes de ser pulado; espera de cota/reserva do nicho do cluster não é mais resetada pelo `forcarNicho`; pendente antigo roda em rotação (menos tentativas nas últimas 24 h primeiro). Defeitos de 27/12 e travas: "panico" no título (dicionário + detector de proparoxítona suspeita -ico/-ica/-ice/-imo/-ulo, sem pegar verbo comum), meta sem acento segura como título (`problemasDeAcentoMeta`), imperativo "Analise esses números" protegido do corretor, referência oficial só entra se o texto usa o valor (INSS contribuição fora do consignado), pendente antigo sem subtítulos não publica mais com aviso (reparo de estrutura para todos). Correções determinísticas: bloco das bets refeito com dados reais do método (30 dias · 4 etapas · 1 meta), consignado (Analise/meta/referência) e passe de acento em título/meta do estoque. Regressão em `scripts/tests/defeitos-28dez.check.ts` e no teste de reserva em `scripts/tests/janela-livre.check.ts`. Efeito esperado: artigo da janela pode sair mais tarde dentro da janela (reserva de até 90 min) em troca de o cluster avançar; cadência 2/dia intacta.

**CTR/snippet (2026-12-28, preparado, aguardando cartão).** Auditoria dos 61 artigos ao vivo: 15 metas abaixo de 110 caracteres, 4 com fórmula/isca (bets e Serasa com "descubra"), 14 títulos acima de 60 truncando no resultado. Curadoria só com defeito provado em `src/lib/seo-rules.ts` (exibição, slugs intactos): títulos ≤60 das páginas perto da página 1 e dos que truncavam (automatizar contas, negociar benefícios, sem planilha, 13º, reserva pais idosos, body doubling, pró-labore irregular, pais idosos/renda variável) e metas 140–155 respondendo a pergunta nas 15 curtas + bets/Serasa + contraproposta (só meta; home e INSS intactos). Robô: prompt de SEO pede título 40–60 com expressão da consulta + benefício/número concreto sem isca e meta 140–155; `problemasDeMolde` avisa título >60 e meta fora de 140–155. Teste em `scripts/tests/seo.check.ts`. Zero clique até 26/12 é majoritariamente amostra/posição (68 impressões, esperado 2–3 cliques); julgar na janela pós-27/12, checkpoint 30/12 e ~03/01.

**Pacote P0 performance/UX (2026-12-28, preparado, aguardando cartão).** Arquivo: HTML pré-renderizado carrega só os 12 cartões da página (antes 62 serializados); lista inteira baixa sob demanda ao focar a busca ou filtrar, total/paginação vêm da contagem por assunto. CSS: utilitários só do painel saíram do CSS público (`@source not` admin/ui/rota admin) e vivem em `src/styles/admin.css`, carregado só em `/admin`. Capa do guia em destaque (texto sem sentido na ilustração antiga) regenera uma vez pela manutenção Cloudflare, cena sem prédio/placa, URL `-v2` marca o feito; fallback Pexels mantido.

**Retenção e contagem honesta (2026-12-29, preparado, aguardando cartão).** Painel mostrava tempo médio de poucos segundos por nicho: artefato de medição, não prova de leitura — visitas do próprio admin contavam, prerender especulativo podia iniciar a contagem antes de abrir, bot/preview contava, trocar de aba encerrava a visita, fechar a aba perdia o envio (import dinâmico no pagehide) e a média por nicho era média de médias por post sem ponderar visitas. Agora: admin marca o navegador (`pauta-nao-contar`), prerender só conta após abrir, bot/preview fora, tempo engajado só com aba visível (pausa/retoma), envio com fetch keepalive e média ponderada por visitas. Retenção sem e-mail/dark pattern: no celular o texto vem logo após o hero (coluna lateral sumário/Depois deste guia só no desktop) e ponte "Continue neste assunto" com 2 relacionados entra no meio do artigo longo; progresso, salvos, Continue lendo e Leia também seguem. Amostra segue pequena: julgar retenção com centenas de visitas reais, não dezenas.

**Travas dos defeitos de 2026-12-28 (2026-12-29, preparado, aguardando cartão).** Títulos "Diferenca"/"graca" e meta "Conheca a diferenca": cedilha entrou no dicionário (`diferenca`, `graca`, `conheca`, `autonomo` e família -ença conhecida) e o detector de suspeitas ganhou a família -ença(s) para palavra desconhecida. Dado "30 dias" da cena narrativa de abertura sem marcador imagine/exemplo ("cliente pediu trinta dias a mais"): `fraseDeCenaNarrativa` trata cena em segunda pessoa com evento específico e sem atribuição/regra como hipótese — não vira destaque nem entra na extração determinística; número com atribuição (Selic/Copom, prazo legal) passa. Resíduo "(Text excerpt)" em rótulo e "Checkpoint:" no corpo reprovam em `problemaDoFato`/`errosMecanicos`. Publicados corrigidos pela manutenção determinística: passe de acento/resíduo em título/meta/corpo/resumo do estoque e ajustes de bloco dos dois artigos (`AJUSTES_DADOS_FRACOS`, marcador em valor ou rótulo, idempotente). Regressão com redação real em `scripts/tests/defeitos-29dez.check.ts`.

**Conserto lateral do artigo (2026-12-29, preparado, aguardando cartão).** Não era manutenção normal: o CSS do admin, importado por efeito colateral na rota, era agregado ao bundle público e carregado depois do CSS do site; o `.hidden` dele vencia o `lg:flex` da coluna lateral, que sumia no desktop e jogava o artigo na coluna de 220px ("O tema em números" espremido). Agora o CSS do admin entra por `?url` + link só no head de `/admin`, a lateral usa `max-lg:hidden` e o bloco de números não quebra palavra letra a letra.

**100% automático, sem revisão humana (2026-12-29, preparado, aguardando cartão).** Decisão de Augusto: "não quero revisar nada, quero que tudo vá 100% automático". `require_review`/`sensitive` do nicho não seguram mais publicação (sensível mantém o aviso no texto). Defeito conhecido (auditoria, acento, estrutura, mecânico, 3 dados, caractere estrangeiro, texto incompleto, cópia/fonte) dispara reparo automático: saneamento + até 2 reescritas corrigindo o motivo, com reauditoria completa a cada volta. Persistindo, o rascunho é **descartado sem gravar pendente e sem publicar defeituoso**; subtema não é marcado usado e a janela cai para o próximo candidato na mesma rodada (reserva do cluster intacta). Pendente antigo: reescrita já na 1ª tentativa de reprocessamento; na 4ª, persistindo, descarta e libera o subtema para regeração. Painel renomeia a fila para "reparo automático"; alertas de fila/pendente preso viram log, sem chamar humano. Trade-off declarado: sem olho humano em tema YMYL, a proteção é só a auditoria automática — defeito que ela não detecta publica; em troca, nada acumula em "Revisar e publicar" e a janela não fica refém de um item. Regressão em `scripts/tests/automatico.check.ts` + expectativas atualizadas em pipeline/sources/revisao.

**Fase 1 inspirada no DeskcommCRM — fila, radar e telemetria de IA (29/12/2026, preparado, aguardando cartão).** Augusto aprovou adaptar as lógicas de operação (não o produto CRM/WhatsApp). Três peças, sem tocar cadência, reserva do cluster ou 100% automático: (1) **fila explícita de manutenção** (`editorial_jobs`, patch 014): completar fatos, capas e radar viram trabalhos com prioridade, tentativas, espera crescente (5/15/45 min), reserva atômica (`claim_editorial_jobs`, só `service_role`), idempotência (trabalho igual queued/running não duplica; radar 1×/hora) e motivo/resultado gravados; esgotado vira `dead` e aparece no radar, nunca some em silêncio. Publicação NÃO entra na fila. (2) **Radar editorial** na Saúde do robô + snapshot horário em `pipeline_runs` (passo `radar`): robô parado, janela aberta sem artigo, reparo envelhecendo, sem capa, capa ainda no fallback Pexels, menos de 3 dados, meta curta, trabalho esgotado/aguardando, cota de IA e nicho pausado — tudo resolvido pelo robô sozinho, sem fila de revisão humana. (3) **Telemetria/orçamento de IA por tarefa** (`ai_usage`): cada chamada Gemini/Cloudflare registra provedor, modelo, tarefa (gerar/reescrever/auditar/seo/ideias/dados/estrutura/capa/conferência visual), status ok/erro/cota, tokens (usageMetadata) ou neurons estimados (~118/capa FLUX 8 steps) e latência — sem chave, prompt ou texto. Orçamento diário generoso por tarefa (`AI_DAILY_BUDGET`, ajustável por env `AI_BUDGET_<TAREFA>`); estourado vira `QuotaError` da tarefa e a janela cai para o próximo candidato/fallback, como cota normal. **Patch 014 pode rodar antes ou depois do código**: sem as tabelas, o robô cai no comportamento anterior (manutenção direta, sem telemetria) e a Saúde só mostra o aviso para rodar o patch. Regressão em `scripts/tests/fase1.check.ts`; simulação do robô ganhou as tabelas/RPC. Limite honesto: neurons são estimativa, orçamento conta chamadas (não custo em dinheiro, provedores gratuitos) e a fila cobre manutenção — publicação continua no fluxo da janela.

## Cota do Supabase Free (30/12/2026)

Egress estourou 8,688/5 GB (174%) e log ingestion 1,689/1 GB (169%) no ciclo
11/12–11/01, com restrição anunciada para 26/01/2027 se continuar acima.
Causas: capas servidas pelo Storage sem cache (`private, no-cache`) a cada
visita; manutenção relendo o conteúdo de todos os posts a cada heartbeat;
prerender relendo settings/nichos/listas por página a cada deploy; polling
do painel de saúde de 1 em 1 min. Reduções aplicadas, sem mudar cadência,
reserva do cluster nem o 100% automático:

- Capas/miniaturas são baixadas uma vez por deploy e servidas pelo GitHub
  Pages (`capas-local/`, ver `scripts/localizar-capas.ts`); falha de download
  mantém a URL do Storage. Navegação interna que busca dados novos no
  navegador ainda pode carregar capa pelo Storage.
- Manutenção espaçada por janela de idempotência: radar e completar fatos
  a cada 6 h, capas a cada 3 h (antes: a cada rodada do heartbeat).
- Cache de leitura no servidor durante o prerender (settings, nichos,
  listas, artigo, contagens): uma consulta por build, não por página.
- Consultas enxutas: alerta de fila sem conteúdo e uma vez por rodada;
  settings/secret só com as colunas usadas; radar/painel com limites menores;
  polling da Saúde do robô a cada 5 min.
- Retenção: `pipeline_runs`/`ai_usage` apagados após 90 dias e trabalhos
  concluídos/esgotados após 30 dias, na rodada do radar.
- Não mexer: heartbeat de ~10 min fora da janela sustenta as janelas de
  9h/15h sem depender do schedule do GitHub; reduzir a frequência dele
  troca cota por risco de janela perdida. O deploy diário agendado
  (06:00 UTC) reconstrói o site mesmo sem mudança — removê-lo exige editar
  o workflow pelo navegador.

## Resíduo de bastidor em inglês — causa e limpeza genérica (30/12/2026, preparado, aguardando cartão)

O rótulo "(Text excerpt)" do artigo do CPF (28/12) seguiu ao vivo em 30/12
mesmo com a correção de 29/12 publicada. Causa provada no código: o passe
de manutenção limpava título/meta/corpo/resumo, mas **não tocava
`hero_facts`** — e o resíduo morava no rótulo do destaque. A única via era
o ajuste pontual por slug dentro do lote de completar dados (job espaçado
a cada 6 h pela cota do Supabase), sem radar enxergando (factCount contava
3). O "Checkpoint :" do corpo também escapou: ficava no meio do parágrafo
com espaço antes dos dois pontos, e o regex exigia início de linha.

Correção na raiz, sem depender de slug nem de lote: `limparResiduoIngles`/
`limparResiduoFatos` em `src/lib/seo-rules.ts` (placeholder entre
parênteses/colchetes ou solto sai; Checkpoint/Warning/Note viram
Atenção/Nota em qualquer posição de frase), aplicados no saneamento
(geração/reprocesso, incl. destaques), no passe de manutenção do estoque
(agora gravando `hero_facts` limpo) e na leitura pública como rede de
segurança — o leitor não vê resíduo mesmo se o banco ainda o tiver. A
trava `errosMecanicos` passou a detectar Checkpoint/Warning/Note também
no meio do parágrafo, e o radar ganhou item "Resíduo de bastidor em
inglês publicado" (destaque/meta/resumo, sem ler o corpo). Regressão com
a redação real em `scripts/tests/defeitos-29dez.check.ts`.

## Janela das 15h vazia — descarte não consome nicho (31/12/2026, preparado, aguardando cartão)

29 e 30/12 fecharam 1/2 com o robô verde rodando vazio até meia-noite.
Mecanismo provado (investigação de 31/12): cada tentativa sem publicar
gravava `next_run_at = +interval_days`, o pool de 8 nichos esgotava em
4–9 rodadas e nada reabria candidato com a janela livre — efeito do
descarte automático de 29/12 (antes, o defeito virava pendente e ainda
publicava tarde). Correção na raiz, sem tocar cadência (2/dia, minuto
variável), reserva do cluster (90 min/4 tentativas), 3 dados reais nem
100% automático: (1) só publicar consome a agenda; descarte/reparo
reagenda +30 min para regerar ainda na janela; (2) janela livre sem
nicho vencido libera emergência de agenda longa (>3 h, do menos
atrasado), respeitando pausa, inativo, 1 publicação/nicho/dia e esperas
curtas reais (reserva 45 min, cota real 60 min, falha, descarte, fontes
sem novidade 3 h) — decidida pela consulta enxuta que a rodada já faz,
sem leitura nova por heartbeat vazio; (3) orçamento interno de IA vira
telemetria/alerta no caminho de publicação (gerar/reescrever/auditar/
seo/ideias/dados/estrutura nunca bloqueiam nem consultam o banco para
isso; capa/conferência visual mantêm o teto porque têm fallback; cota
real 429 continua QuotaError com espera); (4) descarte no reprocesso
registra "descartado" no motivo, contando no destrave do cluster.
Regressão em `scripts/tests/janela-15h.check.ts` (incl. simulação do
robô publicando por emergência e reagendando descarte) + expectativa de
orçamento atualizada em `fase1.check.ts`.

### Reparo automático termina em publicação (31/12/2026, mesmo pacote)

Captura do Augusto no admin: `credito-com-garantia-sem-golpe` em
"Aguardando revisão" com abertura de uma letra/capitular colada, âncora
solta, autocorreção de trecho prático fechando os dados (1 · 4 etapas ·
30 dias), texto curto (1076/1500), títulos genéricos e subtítulos
demais — reparo não postava depois da revisão. Causas: reprocesso fazia
1 reescrita parcial por janela nomeando só parte dos defeitos, não
conferia proveniência dos dados do reforço, rebaixava defeito mecânico
de pendente antigo a aviso e o admin buscava o log antigo "Aguardando
revisão" que não é mais gravado. Correção: até 2 reescritas na mesma
rodada nomeando TODOS os defeitos (`defeitosReparoPendente`: estrutura,
mecânicos, promessa, proveniência, 3 dados, texto curto <80% do mínimo,
títulos genéricos, subtítulos demais/molde), reauditoria completa a
cada volta, publicação só limpo e mesma severidade para pendente antigo
ou novo; persistindo, segue em reparo até a 4ª tentativa e descarta/
regenera sem humano. Dado nascido do trecho prático da autocorreção não
fecha o bloco de destaque (`problemaDoFato` + reforço rejeitado em
`garantirTresDados`). Admin lê o motivo atual do reparo em
`pipeline_runs` (reprocess/publish), sem o rótulo residual de revisão.
Regressão com a redação da captura + simulação do pendente publicando
na mesma janela em `scripts/tests/janela-15h.check.ts`.

**Falso defeito não queima janela (logs de 31/12/2026, preparado 01/01/2027, aguardando cartão).** Causa exata do 3º dia 1/2: candidatos dos itens 5/8 (IR) e 6/8 (INSS) descartados após reparos por travas de falso defeito — "acima/significa/calcula" tratadas como proparoxítonas sem acento, abertura de uma letra, subtítulos-pergunta demais, texto curto 1164/1500 e tabela sem dados; 1 cota Gemini 429 de manhã. Correção: detector de acento com exceções de verbos/adverbios paroxítonos corretos das famílias -ima/-ica/-ula (ambígua "formula/fórmula" segue suspeita; "próxima/última" no dicionário); reparo mecânico determinístico (`repararMecanicoDeterministico`) no saneamento, na geração e no reprocesso — abertura O/A→Um/Uma (E sai), pergunta-excesso vira declarativo, tabela vazia + "deslize" órfão saem — sem gastar reescrita. Defeito real (texto curto, dado sem fonte) segue para até 2 reescritas/rodada com reauditoria; pendente persistindo descarta/regenera na 2ª tentativa (antes 4ª) e a rodada cai para o próximo pendente (máx. 3) e depois nichos/cluster na mesma rodada, sem consumir a janela. Regressão com a redação real dos logs em `scripts/tests/defeitos-31dez.check.ts`.

**Etapa 2 — dado de método e Checkpoint sem dois pontos (02/01/2027,
preparado, aguardando cartão).** Auditoria de 02/01 leu nos artigos novos
destaque de método ("4 etapas", "1 conversa", "3 meses de revisão
trimestral", "30 vezes" genérico) e callout "> Checkpoint O dinheiro do
abono..." visível. Causas: o reforço de dados pedia número de método no
prompt, `problemaDoFato` só reprovava trecho prático/exemplo, a extração
determinística aceitava etapas/passos sem passar pela trava, e o prompt
sugeria "**Checkpoint**" sem dois pontos — formato que limpeza e detector
não viam. Correção: `problemaDoFato` reprova contagem de
etapas/passos/conversas, frequência/revisão da rotina sem atribuição e
"vezes" sem regra/fonte; extração passa pela trava; prompts de
extração/reforço proibem método (sem dado real, não fecha e cai para o
próximo candidato — pode baixar a taxa, regra dura de 27/12); callout só
em português ("**Atenção:**"); `limparResiduoIngles`/`errosMecanicos`
cobrem Checkpoint/Warning/Note sem negrito e sem dois pontos; radar ganha
"Dado de destaque de método publicado" e resíduo sem dois pontos; fonte
usada no modo fontes entra como evidência da auditoria (número da fonte
não é afirmação sem prova) sem duplicar referência; ajustes pontuais
bets/casal não refezem mais bloco com método (completador/radar tratam só
com número real do tema; sem sustento, mantém e segue no radar).
Regressão com redação real teto/aluguel/abono em
`scripts/tests/dado-metodo-checkpoint.check.ts`; fixtures antigas que
imitavam o defeito (fake "4 etapas") viraram dado real.

**Etapa 3 — esqueleto repetido (02/01/2027, preparado, aguardando
cartão).** Leitura dos 4 recentes mostrou a mesma assinatura sem
sequência idêntica: subtítulos-pergunta, passo a passo, FAQ/dúvidas e
fecho de retomada. Causa: prompt chamava a estrutura do nicho de
"obrigatória" (default com FAQ/conclusão) contra o anti-molde, e
`mesmoEsqueleto` só via sequência exata de blocos. Correção:
`formatoEditorial` escolhe formato pelo tema (comparação, procedimento,
erro/conserto, caso, decisão, conferência/resposta) nos modos pauta e
fontes; estrutura do nicho vira cardápio no prompt; passo a passo +
FAQ/dúvidas no mesmo artigo bloqueia para reescrita/reparo automático
e conta como mesmo esqueleto do anterior; fecho genérico vira aviso de
molde. Procedimento legítimo sem FAQ e comparação sem passo passam.
Regressão com headings reais teto/abono/aluguel em
`scripts/tests/etapa3-esqueleto.check.ts`.

**Etapa 4 — CTR nas páginas com impressão (02/01/2027, preparado,
aguardando cartão).** Search Console até 31/12: 83 impressões, 0
cliques, posição 16,3; consultas reais de salário/INSS. Só as duas
páginas com mais impressão mudam de snippet (exibição, slugs intactos):
"Primeiro salário: o que fazer e quanto guardar" e "Desconto no
holerite: o que é e como funciona o INSS", metas 140–155 respondendo a
consulta de cara, sem isca e sem número inventado (2% a 10% é do
próprio artigo). Links contextuais idempotentes na leitura apontam
primeiro salário, 13º e cartão do primeiro emprego para essas páginas,
com âncora descritiva. PJ/INSS, que já abre com a consulta exata, fica
intacto. Zero clique segue aritmética de posição/volume; julgar em
janela de 7 dias de janeiro contra dezembro, sem prometer clique.
Regressão em `scripts/tests/etapa4-ctr.check.ts`.

**Sidebar/colunas do artigo (2027-01-02, prévia aprovada, aguardando
cartão).** Divisão da referência adaptada ao Pauta: título, resumo e
linha de autoria centralizados; texto de 680px à esquerda e lateral
larga de 340px à direita (vão de 56px) a partir de 1190px. Durante o
artigo o sumário de tópicos acompanha a leitura fixo na lateral; a
sidebar só rola no final — libera e desce junto com a página revelando
"Depois deste guia" e a trilha, parando no fim do artigo, sem rolagem
interna. "Leia também" segue em largura total, sem sidebar. Abaixo de
1190px: uma coluna, texto primeiro e sumário recolhível depois dos
dados de destaque. Regressão em `scripts/tests/sidebar-artigo.check.ts`.

**Redes sociais no site (2027-01-02, preparado, aguardando cartão).**
Ícones discretos no header (desktop, some abaixo de 1100px para não
apertar o masthead) e no rodapé, somente contas prontas e confirmadas:
Instagram @pautablogbr e Página facebook.com/pautablog. Pinterest, X e
TikTok entram quando as contas existirem — nenhuma URL inventada.
Alvo de toque de 44px, rótulo acessível, nova aba com noopener.
Regressão em `scripts/tests/redes-sociais.check.ts`.
