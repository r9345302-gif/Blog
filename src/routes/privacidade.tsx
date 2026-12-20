import { createFileRoute, Link } from "@tanstack/react-router";
import { loadSite, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/privacidade")({
  loader: async ({ context: { queryClient } }) => ({ site: await loadSite(queryClient) }),
  head: ({ loaderData }) =>
    seoHead({
      site: loaderData?.site,
      title: "Política de privacidade",
      description:
        "Como o Pauta trata dados de navegação, cookies, comentários e anúncios, e quais são os seus direitos pela LGPD.",
      path: "/privacidade",
    }),
  component: Privacy,
});

function Privacy() {
  return (
    <div className="prose-article mx-auto max-w-2xl px-4 py-16">
      <h1 className="font-sans text-[clamp(1.65rem,3.3vw,2.35rem)] font-black">
        Política de privacidade
      </h1>
      <p>
        Esta página explica, em português claro, quais dados o Pauta coleta, para quê, e como
        você pode exercer os seus direitos. Última atualização: dezembro de 2026.
      </p>

      <h2>O que coletamos</h2>
      <p>
        Registramos de forma anônima quais páginas são visitadas e por quanto tempo, para
        entender quais assuntos interessam mais aos leitores. Esse registro usa um identificador
        aleatório salvo no seu navegador e o endereço da página de origem, sem nome, e-mail ou
        qualquer dado que identifique você diretamente. Os dados ficam guardados na nossa
        infraestrutura (Supabase).
      </p>
      <p>
        Ao comentar, o nome que você informa e o texto do comentário ficam públicos no artigo.
        Avaliações são anônimas e vinculadas apenas ao identificador aleatório do navegador.
        Para limitar spam e abusos, guardamos por poucos dias um código temporário derivado do
        endereço de rede do visitante; ele não permite identificar você e não é usado para outra
        finalidade.
      </p>
      <p>
        Não pedimos cadastro para ler, não coletamos e-mail para newsletter e não vendemos dados
        de leitores.
      </p>

      <h2>Cookies e armazenamento local</h2>
      <p>
        Usamos o armazenamento local do seu navegador para lembrar preferências suas: tema
        claro/escuro, artigos salvos para ler depois, o nome usado ao comentar e a sua escolha
        sobre cookies. Nada disso sai do seu aparelho, exceto o identificador anônimo de
        navegação descrito acima.
      </p>

      <h2>Anúncios e cookies de terceiros (Google AdSense)</h2>
      <p>
        O Pauta pode exibir anúncios por meio do Google AdSense. Fornecedores de terceiros,
        incluindo o Google, usam cookies para exibir anúncios com base nas suas visitas anteriores
        a este e a outros sites. O uso de cookies de publicidade pelo Google permite que ele e
        seus parceiros exibam anúncios mais relevantes para você.
      </p>
      <p>
        Você pode desativar a publicidade personalizada nas{" "}
        <a href="https://www.google.com/settings/ads" target="_blank" rel="noreferrer">
          Configurações de anúncios do Google
        </a>{" "}
        e saber mais sobre como o Google usa dados de sites parceiros em{" "}
        <a
          href="https://policies.google.com/technologies/partner-sites"
          target="_blank"
          rel="noreferrer"
        >
          Como o Google usa informações de sites ou apps que utilizam nossos serviços
        </a>
        . Também é possível recusar cookies de publicidade no aviso exibido neste site e apagar
        cookies a qualquer momento nas configurações do seu navegador.
      </p>
      <p>
        As fontes do site são carregadas do Google Fonts, que pode receber o endereço de rede do
        visitante nessa requisição.
      </p>

      <h2>Seus direitos (LGPD)</h2>
      <p>
        Pela Lei Geral de Proteção de Dados (Lei nº 13.709/2018), você pode pedir confirmação de
        tratamento, acesso, correção, anonimização ou exclusão dos seus dados pessoais, além de
        informações sobre compartilhamento. Como a leitura é anônima, na prática isso se aplica
        principalmente a comentários publicados com o seu nome.
      </p>
      <p>
        Para remover um comentário ou exercer qualquer direito, escreva para{" "}
        <a href="mailto:pauta.blog.suporte@gmail.com">pauta.blog.suporte@gmail.com</a> ou fale
        com a gente pela página de <Link to="/contato">contato</Link>. Respondemos no menor
        prazo possível.
      </p>

      <h2>Mudanças nesta política</h2>
      <p>
        Se esta política mudar, atualizamos esta página e a data no topo. Mudanças relevantes
        serão avisadas no próprio site.
      </p>
    </div>
  );
}
