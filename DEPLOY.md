# Como colocar no ar

O site roda no GitHub Pages, os dados no Supabase e o robô no GitHub Actions. Leva cerca de 30 minutos. Depois de no ar, o dia a dia está em [docs/OPERACAO.md](docs/OPERACAO.md).

## 1. GitHub

1. O repositório precisa ser **público** (Actions e Pages gratuitos).
2. Settings → Pages → Source: **GitHub Actions**.
3. Endereço do site: o workflow publica na **raiz** do domínio próprio (`pautablog.com.br` por padrão), com `SITE_BASE=/` fixado no build. Para usar outro domínio, crie a variável `CUSTOM_DOMAIN`, aponte o DNS para o GitHub Pages e **não** configure subpasta em `SITE_BASE` (a variável é obsoleta e só serve para builds locais de teste).
4. Settings → Code security: ligue **Secret scanning** e **Push protection**.

## 2. Supabase

1. Crie um projeto em supabase.com.
2. SQL Editor → cole todo o `supabase/schema.sql` → Run. Num projeto novo basta isso: o arquivo já inclui todas as atualizações.
3. Authentication → Users → Add user (e-mail e senha, já confirmado).
4. SQL Editor → transforme esse usuário em admin:
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'SEU_EMAIL'
   on conflict (user_id, role) do nothing;
   ```
5. Authentication → Sign In / Providers: desligue **"Allow new users to sign up"** e confira que o MFA por app autenticador (TOTP) está ligado.
6. Project Settings → API: anote a URL, a chave pública (publishable) e a chave secreta (service_role).

## 3. Chaves no GitHub

Settings → Secrets and variables → Actions.

**Secrets** (guardam segredos; ninguém vê depois de salvos):

| Nome | Obrigatório | Para quê |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | sim | O robô e o backup escrevem no banco. Nunca mostre nem cole essa chave em lugar nenhum |
| `GEMINI_API_KEY` | não | Não é mais usada: a chave do Gemini é cadastrada por nicho, em Admin → Nichos → Inteligência artificial. Pode apagar o secret |
| `SUPABASE_URL` | não | Se não existir, usa a variável `VITE_SUPABASE_URL` |
| `ALERT_WEBHOOK_URL` | não | Aviso (Discord, Slack ou Telegram) quando um nicho é pausado |

**Variables** (podem ser públicas):

| Nome | Obrigatório | Para quê |
|---|---|---|
| `VITE_SUPABASE_URL` | sim | Endereço do projeto no Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | sim | Chave pública (vai no site de qualquer forma) |
| `SITE_BASE` | não | Obsoleta no deploy atual: o workflow publica na raiz (`/`) do domínio próprio. Mantida apenas para builds locais de teste |
| `CUSTOM_DOMAIN` | não | Domínio próprio do Pages (o workflow usa `pautablog.com.br` quando a variável não existe) |
| `VERIFY_BUILD` | — | Removida: a verificação antes de publicar é sempre obrigatória e não tem chave para desligar |
| `GEMINI_IMAGE_MODEL` | não | Modelo de imagem das capas (padrão: `gemini-2.5-flash-image`) |
| `MAX_COVERS_PER_DAY` | não | Teto de capas geradas por dia (padrão: 20) |

## 4. Primeiro uso

1. Actions → **Publicar site** → Run workflow.
2. Abra `/admin` no endereço do site e entre. Em Configurações gerais → "Segurança da conta", ative a verificação em duas etapas.
3. Em Configurações gerais, preencha o nome, o **endereço do site** (na raiz do domínio próprio, ex.: `https://pautablog.com.br`), o idioma, o fuso horário e os textos.
4. Abra **Nichos → (nicho) → Inteligência artificial (Gemini)** e cole a chave daquele assunto (uma por nicho; sem chave, o nicho não publica).
5. Crie um nicho e clique em "Gerar post agora" para testar. Esse botão conta como o post do dia desse nicho.
6. Actions → **Robô de posts** → Run workflow. A partir daí ele roda sozinho de 5 em 5 minutos (e, se sobrar fila, uma rodada chama a próxima na hora).

## 5. Projeto que já existia: atualizações do banco

O `schema.sql` completo só serve para projetos novos. Num projeto antigo, rode no SQL Editor só os patches que ainda não rodou, em ordem. Todos podem rodar mais de uma vez, e cada um traz no fim o bloco "DESFAZER".

| Arquivo (`supabase/patches/`) | O que faz | Quando rodar |
|---|---|---|
| `002-saude-do-robo-e-deploy-automatico.sql` | Aba Saúde do robô e recriação automática do site | Antes de subir o código |
| `003a-limites-e-funcoes.sql` | Limites anti-abuso e funções de comentário, avaliação e visita | Antes de subir o código |
| `003b-fechar-acessos-diretos.sql` | Fecha as portas diretas (niches por colunas, comentários e avaliações só pelas funções) | **Depois** que o código novo foi publicado |
| `004-seo-fuso-e-politica-editorial.sql` | Fuso horário, política editorial, tema sensível | Antes de subir o código |
| `005-capas-com-ia.sql` | Capas de artigo geradas por IA e o balde de imagens | Antes de subir o código |
| `006-fontes-de-referencia.sql` | Fontes por nicho, créditos de capa e itens de origem | Antes de subir o código |
| `007-apagar-posts-com-nicho.sql` | Apaga os posts quando o nicho é apagado diretamente no banco | Antes de subir o código |
| `008-autores.sql` | Perfis editoriais, vínculos e assinatura opcional dos posts | **Antes de publicar o código da Fase 2 ou posterior** |
| `009-imagens-das-fontes.sql` | Imagem principal da página de referência | Antes de subir o código |
| `010-dados-da-head.sql` | Os três dados com fonte na faixa da head | Antes de subir o código |
| `011-chave-por-nicho.sql` | Uma chave do Gemini por nicho (tabela fechada para visitantes) | **Antes de subir o código desta versão** |
| `012-chave-cloudflare-no-banco.sql` | Account ID + token da Cloudflare em `secret_settings` (capas ilustradas pelo painel) | Antes de salvar a chave no painel; o código pode subir antes |

## 6. Segurança

- Nunca coloque a `service_role` em arquivo do projeto, print ou conversa. Ela só existe como secret do GitHub.
- Mantenha o cadastro público desligado e a verificação em duas etapas ativada.
- O backup semanal fica num balde **privado** (Supabase → Storage → `backups`). Não inclui a chave do Gemini.

### Atualização: fontes de referência e imagens grátis
1. Rode `supabase/patches/006-fontes-de-referencia.sql` no SQL Editor **antes** de subir o código novo.
2. Capas ilustradas grátis via Cloudflare Workers AI: rode `supabase/patches/012-chave-cloudflare-no-banco.sql` e salve Account ID + token em Admin → Configurações gerais → Capas ilustradas (ver `docs/OPERACAO.md`). Opcional (GitHub → Settings → Secrets → Actions): `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_TOKEN` (fallback), `PEXELS_API_KEY`, `UNSPLASH_ACCESS_KEY`.
