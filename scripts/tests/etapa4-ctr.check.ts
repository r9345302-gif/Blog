/** CTR etapa 4 (02/01/2027): snippet das páginas com impressão segue a
 * consulta real do Search Console, sem isca; link contextual idempotente. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { TITULOS_DIFERENCIADOS, METAS_CORRIGIDAS } from "../../src/lib/seo-rules.ts";
import { linkContextual } from "../../src/lib/internal-links.ts";

test("CTR etapa 4: título abre com a consulta real e meta responde sem isca", () => {
  assert.equal(
    TITULOS_DIFERENCIADOS["primeiro-salario-como-organizar"],
    "Primeiro salário: o que fazer e quanto guardar",
  );
  assert.equal(
    TITULOS_DIFERENCIADOS["desconto-no-holerite-salario-liquido"],
    "Desconto no holerite: o que é e como funciona o INSS",
  );
  for (const slug of ["primeiro-salario-como-organizar", "desconto-no-holerite-salario-liquido"]) {
    const meta = METAS_CORRIGIDAS[slug]!;
    assert.ok([...meta].length >= 140 && [...meta].length <= 155, `${slug}: meta ${[...meta].length}`);
    assert.ok(!/\b(descubra|aprenda|clique|confira)\b/iu.test(meta), `${slug}: meta com isca`);
  }
  // Número da meta existe no artigo (guardar de 2% a 10%).
  assert.match(METAS_CORRIGIDAS["primeiro-salario-como-organizar"]!, /2% a 10%/);
});

test("CTR etapa 4: link contextual entra uma vez e não duplica", () => {
  const corpo = "Texto do artigo sobre o primeiro pagamento.";
  const uma = linkContextual("primeiro-salario-como-organizar", corpo);
  assert.match(uma, /\[desconto no holerite: o que é e como funciona o INSS\]\(\/post\/desconto-no-holerite-salario-liquido\/\)/);
  assert.equal(linkContextual("primeiro-salario-como-organizar", uma), uma);
  assert.equal(linkContextual("outro-artigo", corpo), corpo);
});
