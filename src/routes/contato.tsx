import { createFileRoute, Link } from "@tanstack/react-router";
import { loadSite, seoHead } from "@/lib/seo";
import { blogConfig } from "@/data/blog.config";

export const Route = createFileRoute("/contato")({
  loader: async ({ context: { queryClient } }) => ({ site: await loadSite(queryClient) }),
  head: ({ loaderData }) =>
    seoHead({
      site: loaderData?.site,
      title: "Contato",
      description: "Fale com a equipe do Pauta: correções, sugestões de pauta e privacidade.",
      path: "/contato",
    }),
  component: Contact,
});

function Contact() {
  const email = blogConfig.contato.email.trim();
  return (
    <div className="prose-article mx-auto max-w-2xl px-4 py-16">
      <h1 className="font-sans text-[clamp(1.65rem,3.3vw,2.35rem)] font-black">Contato</h1>
      <p>
        Achou um erro num guia, quer sugerir um tema ou precisa falar sobre privacidade e
        remoção de comentário? É por aqui.
      </p>
      {email ? (
        <p>
          Escreva para{" "}
          <a href={`mailto:${email}`} className="font-semibold">
            {email}
          </a>{" "}
          contando o assunto no título da mensagem. Para correções, inclua o link do artigo e o
          trecho em questão — corrigimos e registramos a data de atualização no texto.
        </p>
      ) : (
        <p>
          Nosso canal direto de contato está sendo definido. Enquanto isso, você pode deixar sua
          mensagem nos comentários do artigo relacionado — lemos todos — e conhecer melhor o
          projeto na página <Link to="/sobre">Sobre nós</Link>. Para assuntos de privacidade,
          veja também a nossa <Link to="/privacidade">política de privacidade</Link>.
        </p>
      )}
      <p>
        O Pauta publica conteúdo educacional de finanças pessoais e não oferece consultoria
        financeira individual, então não conseguimos analisar casos pessoais por mensagem. Para
        decisões importantes, procure um profissional habilitado.
      </p>
    </div>
  );
}
