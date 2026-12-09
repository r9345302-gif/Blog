// Aplica o tema salvo (ou o do sistema) antes do CSS carregar, para não
// piscar o tema claro em quem usa escuro. Arquivo externo de propósito: o
// site não usa scripts inline (ver a CSP em src/routes/__root.tsx). Sem
// dependências e sem acesso à rede.
(function () {
  try {
    var t = localStorage.getItem("blog-theme");
    if (t === "dark" || (!t && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
      document.documentElement.classList.add("dark");
    }
  } catch (e) {}
})();
