# Fase 3 — Links internos automáticos e navegação
- [x] Confirmar: build e sitemap passam, mas `Verificar o site gerado` falha e o deploy é pulado; o log público não revela a mensagem interna.
- [x] Causa encontrada e corrigida: faltava a coluna `posts.cover_credit`; rodado `supabase/patches/006-fontes-de-referencia.sql` no SQL Editor do Supabase.
- [x] Confirmar/aplicar o patch 008 da Fase 2, requisito para publicar o código atual; depende do banco externo do usuário.
- [x] Links relacionados por tags, nicho e recência, sem duplicar o bloco lateral existente.
- [x] Navegação anterior/próximo e página de nicho com descrição e tags mais usadas.
- [x] Aviso não bloqueante para artigos sem links internos; links internos/externos do Markdown conferidos.
- [x] Testes e documentação concluídos; nenhum patch SQL para a Fase 3.
- [x] Reexecutar o GitHub Pages após confirmar 008 e verificar a publicação real.
