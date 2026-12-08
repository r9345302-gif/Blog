# Fase 3 — Links internos automáticos e navegação
- [x] Confirmar: build e sitemap passam, mas `Verificar o site gerado` falha e o deploy é pulado; o log público não revela a mensagem interna.
- [x] Causa encontrada e corrigida: faltava a coluna `posts.cover_credit`; rodado `supabase/patches/006-fontes-de-referencia.sql` no SQL Editor do Supabase.
- [x] Confirmar/aplicar o patch 008 da Fase 2, requisito para publicar o código atual; depende do banco externo do usuário.
- [x] Links relacionados por tags, nicho e recência, sem duplicar o bloco lateral existente.
- [x] Navegação anterior/próximo e página de nicho com descrição e tags mais usadas.
- [x] Aviso não bloqueante para artigos sem links internos; links internos/externos do Markdown conferidos.
- [x] Testes e documentação concluídos; nenhum patch SQL para a Fase 3.
- [x] Reexecutar o GitHub Pages após confirmar 008 e verificar a publicação real.

# Fase 4 — Imagens das fontes e estrutura de leitura

- [x] Fontes: só páginas de artigo entram na fila; listas de categoria, tag e busca servem apenas para descobrir links.
- [x] Capa do artigo reescrito vem da imagem principal da fonte (baixada, reduzida e publicada no Storage, com crédito do domínio).
- [x] Estrutura padrão dos posts reescrita para retenção e curiosidade (lacuna de curiosidade, resumo em 30 segundos, H2 em pergunta, comparação, citação, mito, checklist, FAQ e fechamento com link interno).
- [x] Publicar artigos novos a partir da fonte e conferir capa, crédito e estrutura (`/post/deidara-membro-mais-subestimado-da-akatsuki`, `/post/deus-voador-do-trovao-minato` e `/post/sasuke-mse-vs-nagato-edo-tensei`, 07/12/2026).
- [x] robots.txt com curinga: `/category/*/page/` deixou de bloquear a categoria inteira (era o motivo de o robô nunca ler a fonte).
- [x] Descoberta de links só no corpo da página (o menu levava a assuntos fora do tema da fonte).
- [x] Reescrita com até 3 tentativas e sobreposição medida; nomes próprios não contam como cópia.
- [x] Capa mostra o personagem do artigo: nota por imagem (nome no arquivo/alt e nas 3 primeiras palavras do título valem mais; miniatura de YouTube e logotipo perdem), e a imagem vem sempre da fonte principal (`source_urls[0]`).
- [x] Artigo e título presos ao TEXTO [1]: uma fonte só por post, sem misturar personagens de páginas diferentes.
- [x] Revisão respeita a configuração do nicho: com "Revisar antes de publicar" desligado, texto curto, cópia e número fora da fonte viram aviso no log e o artigo publica; só tema sensível e texto abaixo de 40% do mínimo esperam aprovação.
- [x] Links só da área e do tema da fonte: categoria de anime não puxa mais guia de jogo (`/games/`, `/dicas/`) nem contato/sobre.
- [x] Capa em alta definição: o robô pega a maior imagem do `srcset`, tenta o original do arquivo (sem o `-740x400`), grava JPEG de até 2048 px (qualidade 92, 4:4:4) + miniatura WebP 960 px, amplia com Lanczos quando a fonte é pequena e serve as duas versões por `srcSet`; capas antigas são refeitas uma vez com caminho novo (`-hd`), porque o Storage guarda a versão antiga por 1 ano.
- [x] Gemini: 5 tentativas no mesmo modelo e modelo reserva (`gemini-3.5-flash-lite`) quando o 503 persiste; o pico deixou de derrubar a rodada.
- [x] Profundidade do artigo na automação: 6 a 8 H2 em forma de pergunta, proibição de títulos genéricos, tabela para 3+ entidades, 3 a 5 links internos no corpo e link para a página do assunto; o robô passou a receber a lista de artigos publicados (antes nenhum post tinha link no corpo).
- [x] Checagem de estrutura antes de publicar (`estrutura: poucas seções`, `sem lista nem tabela`, `poucos links internos`, `títulos genéricos`) registrada como aviso, sem voltar a exigir revisão.
- [x] Um assunto por artigo: no máximo 2 fontes (a segunda só se responder à mesma pergunta do TEXTO [1]) e título de um tema só.
- [ ] Agendamento: o GitHub entrega o cron de 15 min a cada ~6–8 h; avaliar disparo externo (cron-job.org + PAT) se precisar de pontualidade.

# Fase 5 — Desempenho e limpeza

- [x] Fontes hospedadas no próprio site: Archivo e Newsreader em `woff2` (variable, recortes `latin`/`latin-ext`) em `src/assets/fonts`, `@font-face` em `src/fonts.css`, `preload` das duas fontes do texto e nenhuma requisição ao Google Fonts. Render-blocking caiu de ~730 ms para ~160 ms e o FCP de 1,7 s para 1,05 s; o PageSpeed móvel chegou a 100 em duas das três páginas medidas.
- [x] Chave do PageSpeed Insights no painel (Configurações gerais → Desempenho), com botão de teste; fica em `secret_settings.pagespeed_api_key`.
- [x] 254 tags órfãs removidas (282 → 28); sobrou só o que está ligado a posts publicados.
- [x] Links internos no corpo dos 6 artigos antigos: um parágrafo antes das perguntas frequentes com 3 links descritivos para artigos irmãos.
- [ ] Capa em WebP no desktop: no celular o navegador já escolhe a miniatura WebP de 960 px (~39 KB); a versão grande que sobra é o JPEG de 2048 px usado em telas grandes.
- [x] Imagens no meio do artigo: o robô volta à fonte, pega até 2 imagens do corpo (fora a capa) em WebP de 1200 px com crédito, e o artigo ganha um bloco de 2 cartões com imagens depois da quarta seção. Cada artigo passou de 1 para 4 imagens (capa + fonte + 2 cartões).
- [x] Miniaturas borradas: o arquivo no Storage já era 960 px, mas o navegador de quem já tinha visitado guardava a versão antiga de 419 px por 1 ano (cache imutável). O endereço da miniatura passou a carregar `?v=2`, o que força a versão atual.
- [x] Capas em três tamanhos (2048 / 960 / 240 px) e o cartão informando a própria largura: o quadradinho de 80 px passou a baixar um arquivo de 240 px com nitidez leve, em vez de reduzir 960 px na hora de pintar. Nada é ampliado — capa maior que a fonte só inventa borrão.
- [x] Marca do site: ícones (`.ico`, 32, 192, 512), `apple-touch-icon`, `site.webmanifest`, marca no cabeçalho e no rodapé, e cartão 1200×630 para compartilhamento.
- [x] Título de um assunto só: `mixedTitle()` barra título que junta dois temas ("X e Y"), a geração é refeita com aviso e, se o modelo insistir, o artigo publica com o aviso no log. O prompt ganhou a regra do gancho entre seções.
- [ ] Cron externo para pontualidade de 15 min (depende de token do usuário).
