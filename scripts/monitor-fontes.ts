import { pesquisarFontes } from "../src/lib/pipeline-core.ts";

// O catálogo de fontes muda com o tempo (documentos vencem ou são substituídos).
// O monitor acompanha o que o catálogo realmente tem para este tema: falha se
// alguma fonte aplicável estiver indisponível ou se nenhuma fonte for carregada,
// sem exigir um número fixo de documentos.
const pesquisa = await pesquisarFontes(
  "Orçamento, cheque especial, INSS, MEI, DAS, IRRF, pró-labore, caução, casamento civil, Selic, poupança, cartão de crédito rotativo e consignado",
);
console.log(`fontes válidas: ${pesquisa.fontes.length} | falhas: ${pesquisa.falhas.length}`);
for (const f of pesquisa.fontes) console.log(`OK: ${f.nome} - ${f.url}`);
for (const f of pesquisa.falhas) console.error(`FALHA: ${f}`);

if (pesquisa.falhas.length || !pesquisa.fontes.length) process.exitCode = 1;
