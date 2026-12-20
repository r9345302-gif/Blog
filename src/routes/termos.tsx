import { createFileRoute, Link } from "@tanstack/react-router";
import { loadSite, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/termos")({
  loader: async ({ context: { queryClient } }) => ({ site: await loadSite(queryClient) }),
  head: ({ loaderData }) =>
    seoHead({
      site: loaderData?.site,
      title: "Termos de uso",
      description:
        "Regras de uso do Pauta: conteúdo educacional, limites da informação e comentários.",
      path: "/termos",
    }),
  component: Terms,
});

function Terms() {
  return (
    <div className="prose-article mx-auto max-w-2xl px-4 py-16">
      <h1 className="font-sans text-[clamp(1.65rem,3.3vw,2.35rem)] font-black">Termos de uso</h1>
      <p>Última atualização: dezembro de 2026.</p>

      <h2>Conteúdo educacional</h2>
      <p>
        O Pauta publica guias educacionais de finanças pessoais, casa e mente. O conteúdo é
        informação geral: não é recomendação financeira individual, não promete retorno e não
        substitui a orientação de um profissional habilitado para a sua situação. Taxas, prazos e
        regras citados podem mudar; confira sempre a fonte oficial antes de decidir.
      </p>

      <h2>Como produzimos</h2>
      <p>
        Usamos inteligência artificial como apoio de produção — para rascunhar, organizar e
        conferir — com revisão editorial antes da publicação. Quando erramos, corrigimos e
        registramos a data de atualização no artigo. Detalhes na página{" "}
        <Link to="/sobre">Sobre nós</Link>.
      </p>

      <h2>Comentários</h2>
      <p>
        Ao comentar, você é responsável pelo que escreve. Comentários com spam, ofensa, dados
        pessoais de terceiros ou conteúdo ilegal podem ser removidos sem aviso. Para pedir a
        remoção de um comentário seu, fale com a gente pela página de{" "}
        <Link to="/contato">contato</Link>.
      </p>

      <h2>Uso do conteúdo</h2>
      <p>
        Você pode compartilhar links dos artigos livremente. A reprodução integral dos textos e
        ilustrações sem autorização não é permitida; trechos curtos com crédito e link para o
        artigo original são bem-vindos.
      </p>

      <h2>Anúncios</h2>
      <p>
        O site pode exibir anúncios de terceiros, incluindo o Google AdSense. Anúncios são
        identificados como publicidade e não representam recomendação do Pauta. Como tratamos
        cookies de publicidade está na nossa <Link to="/privacidade">política de privacidade</Link>.
      </p>

      <h2>Mudanças</h2>
      <p>
        Estes termos podem ser atualizados; a versão vigente é sempre a desta página, com a data
        no topo.
      </p>
    </div>
  );
}
