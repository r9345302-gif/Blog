// Aplica o tema salvo (ou o do sistema) antes do CSS carregar, para não
// piscar o tema claro em quem usa escuro. Arquivo externo de propósito: o
// site não usa scripts inline (ver a CSP em src/routes/__root.tsx). Sem
// dependências e sem acesso à rede.
//
// ATENÇÃO: usa a mesma chave e os mesmos valores do resto do site
// (src/lib/tema.ts e o script inline de __root.tsx): chave "tema",
// valores "escuro"/"claro". Uma versão antiga deste arquivo usava
// "blog-theme"/"dark" — divergente, e por isso nunca poderia ler a
// escolha salva pelo botão de tema. Hoje o arquivo não é carregado por
// nenhuma página (o tema usa o script inline); mantido alinhado para
// não voltar a divergir caso passe a ser usado.
(function () {
  try {
    var t = localStorage.getItem("tema");
    var escuro =
      t === "escuro" || (!t && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", escuro);
  } catch (e) {}
})();
