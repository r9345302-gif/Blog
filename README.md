# BlogFlow AI

Sistema de blogs por assunto ("nichos") que se escreve e se publica sozinho.

- **Site:** React 19 + TanStack Start 1.168, publicado como site estático (uma página HTML por artigo) no GitHub Pages.
- **Estilo:** Tailwind CSS 4.2.1 + shadcn/ui (Radix). Os tokens de cor vivem em `src/styles/tokens.css` (`:root` claro, `.dark` escuro) e a tipografia do artigo em `src/styles/article.css`.
- **Dados, login e imagens:** Supabase (banco, autenticação e Storage).
- **Robô:** GitHub Actions (`.github/workflows/generate.yml`, a cada ~15 minutos). Usa o Gemini para criar ideias, tópicos, artigo, SEO e capa, e publica.
- **Painel:** `/admin` — nichos, posts, comentários, estatísticas, saúde do robô e configurações gerais.
- **SEO:** pré-render estático (`STATIC_EXPORT=1`, `vite.config.ts`) das páginas principais; o `crawlLinks` alcança os artigos e nichos linkados. O workflow de deploy (`.github/workflows/deploy.yml`) já chama `scripts/build-sitemap.ts`, que gera `sitemap.xml`, `robots.txt`, `feed.xml` e `atom.xml` na pasta de saída. Próximo passo, se quiser: listar explicitamente `/post/*` e `/nicho/*` no pré-render, em vez de depender só dos links rastreados.

## Tema escuro

O botão de sol/lua no cabeçalho alterna entre claro e escuro e salva a escolha em `localStorage` (`blog-theme`). Sem escolha salva, vale a preferência do sistema. Um script inline no `<head>` (`src/routes/__root.tsx`) aplica a classe `.dark` antes do CSS carregar, para não piscar o tema claro. Os valores escuros estão no bloco `.dark` de `src/styles/tokens.css`.

## Posts de exemplo (prévia sem banco)

Sem as variáveis do Supabase, o site usa `src/lib/sample-data.ts`: 4 nichos (Finanças, Tecnologia, Saúde, Viagens) e 10 posts de exemplo — os dois últimos, de 2026-12-09, cobrem mente (Saúde) e bolso (Finanças) com textos práticos e sem estatísticas inventadas. Eles somem sozinhos quando o banco estiver conectado; a publicação real é feita no `/admin` ou direto no Supabase, nunca em Markdown no repositório.

## Como o robô trabalha

1. A cada rodada ele olha os nichos que já venceram (cada nicho tem a própria agenda) e atende um de cada vez, do mais atrasado para o mais novo (até 2 por rodada).
2. Para cada nicho: ideias → tópicos → artigo em blocos (títulos, parágrafos, listas) → metadados de SEO → publica, ou manda para revisão (nichos com revisão obrigatória, temas sensíveis e textos curtos demais).
3. Se algo falha, tenta de novo com espera crescente. Só pausa um nicho depois de várias falhas, e a pausa se desfaz sozinha.
4. Depois dos posts: gera capas com IA (se estiver ligado) e reestrutura artigos antigos sem quebras de linha.
5. Se o conteúdo público mudou (post aprovado, configuração editada...), pede a recriação do site. O site também é recriado todo dia às 06:00 UTC.
6. Toda semana, copia os dados para um balde privado do Supabase (backup).

## Documentos

| Quero… | Leia |
|---|---|
| Montar tudo do zero (GitHub, Supabase, chaves) | [DEPLOY.md](DEPLOY.md) |
| Operar no dia a dia e resolver problemas ("o que fazer se…") | [docs/OPERACAO.md](docs/OPERACAO.md) |
| Ver o pedido original do projeto | [docs/REQUISITOS-ORIGINAIS.md](docs/REQUISITOS-ORIGINAIS.md) |
| Regras para quem altera o código (inclusive o Lovable) | [AGENTS.md](AGENTS.md) |

## Mapa do projeto

| Pasta | O que tem |
|---|---|
| `src/routes/`, `src/components/` | O site público e o painel `/admin` |
| `src/lib/pipeline-core.ts` | O pipeline de IA (ideias → artigo → SEO). Compartilhado entre o robô e o painel; não pode importar nada |
| `src/lib/seo.ts`, `api.ts`, `types.ts` | Metatags, acesso aos dados e tipos |
| `scripts/` | O robô (`generate.ts`, `covers.ts`), o verificador do site (`verify-build.ts`), o sitemap, o backup e a restauração |
| `scripts/tests/` | Testes do robô, do pipeline e do backup |
| `supabase/schema.sql` | Banco completo. `supabase/patches/` guarda as atualizações separadas |
| `.github/workflows/` | `generate` (robô), `deploy` (site), `keepalive`, `backup`, `restore` e `ci` |

## Testes

```sh
node --experimental-strip-types --test scripts/tests/*.check.ts
```

Rodam sem internet e sem chaves (banco, Gemini e relógio são falsos). A CI (`.github/workflows/ci.yml`) roda os mesmos testes a cada envio para a `main`.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/5484f058-ee1e-47ec-a78b-081ad4c129c7).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
