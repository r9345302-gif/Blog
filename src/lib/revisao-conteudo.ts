const tabela =
  "[INSS: tabela de contribuição mensal de 2026](https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal)";
const bcb =
  "[Resolução CMN 4.765, arts. 1º e 3º](https://normativos.bcb.gov.br/Lists/Normativos/Attachments/50875/Res_4765_v2_P.pdf)";
const registrato = "[Registrato do Banco Central](https://www.bcb.gov.br/meubc/registrato)";
const extrato =
  "[extrato de contribuições (CNIS)](https://www.gov.br/pt-br/servicos/emitir-extrato-de-contribuicao-cnis)";

const textos: Record<string, string> = {
  "primeiro-salario-como-organizar": `Subtraia do salário líquido o que precisa durar até o próximo pagamento. Inclua o que você combinou de entregar em casa, o transporte para trabalhar e as parcelas que já assumiu. O saldo do aplicativo, sozinho, não mostra quanto está livre.

## Quanto sobra de um primeiro salário de R$ 1.500?

Imagine que você recebeu R$ 1.500 depois dos descontos. Se a transferência foi menor que o esperado, confira [as rubricas do primeiro holerite](/post/desconto-no-holerite-salario-liquido/) antes de assumir novas despesas.

| Destino neste exemplo | Valor | Saldo após separar |
| --- | ---: | ---: |
| Contribuição em casa | R$ 500 | R$ 1.000 |
| Transporte e refeições | R$ 400 | R$ 600 |
| Telefone e contas pessoais | R$ 150 | R$ 450 |
| Parcela já contratada | R$ 100 | R$ 350 |
| Reserva para imprevistos | R$ 150 | R$ 200 |

Os R$ 200 finais equivalem a R$ 50 por semana se faltarem quatro semanas para o pagamento. Se faltarem cinco, o mesmo saldo vira R$ 40 por semana. Esses valores são uma simulação, não percentuais obrigatórios.

## Como combinar a ajuda em casa?

Pergunte quais contas vencem antes do próximo salário. Combine uma quantia e uma data. Se o valor mudar, refaça a conta antes de comprar a prazo. No exemplo, uma contribuição de R$ 650 no lugar de R$ 500 deixaria apenas R$ 50 livres no mês inteiro.

## E se o dinheiro não cobrir tudo?

Separe despesas essenciais e confira o saldo atualizado das dívidas. Se faltar dinheiro, negocie antes de contratar outro crédito. Compare prazo, valor total e custo efetivo total (CET). O limite disponível na conta não é renda.

Para pessoas físicas e MEIs, os juros remuneratórios do cheque especial estão limitados a 8% ao mês pela ${bcb}. Em um exemplo simplificado, usar R$ 200 durante um mês inteiro à taxa de 8% gera R$ 16 de juros remuneratórios. Tributos e outros componentes do CET não entram nessa conta.

> **Correção de 15/12/2026:** a versão anterior indicava juros mensais acima de 10% para esse público. O limite se refere aos juros remuneratórios da modalidade.

## O que conferir na primeira semana

1. Marque o próximo pagamento e os vencimentos no calendário.
2. Compare o gasto real dos primeiros sete dias com o saldo semanal.
3. Ajuste antes de assumir parcelas. Confira [como funciona a fatura do cartão](/post/cartao-de-credito-primeiro-emprego/).

Se sobrar menos que o planejado, altere a estimativa do próximo mês. O primeiro orçamento serve para descobrir os custos reais da rotina.`,
  "inss-pro-labore-quanto-pagar": `Para conferir o INSS do pró-labore, identifique quem pagou a remuneração, qual foi a base de contribuição e o que já foi recolhido na mesma competência. O sócio não escolhe livremente entre as alíquotas do MEI, do plano simplificado e da contribuição sobre remuneração paga por empresa.

## O que separar antes de fazer a conta?

Peça o demonstrativo do pró-labore e identifique a competência, a remuneração bruta, as retenções e o valor líquido. Separe os comprovantes de outros vínculos do mesmo mês. [Pró-labore e distribuição de lucros](/post/pro-labore-autonomo-fluxo-de-caixa/) são conceitos distintos.

Quando um contribuinte individual presta serviço a uma empresa, cabe, em regra, à empresa arrecadar a contribuição descontada da remuneração. Veja o [art. 4º da Lei 10.666/2003](https://www2.camara.leg.br/legin/fed/lei/2003/lei-10666-8-maio-2003-496649-normaatualizada-pl.html). A forma de cálculo depende do enquadramento e das exceções aplicáveis.

## Como conferir o desconto no recibo?

Se o demonstrativo indicar base de R$ 3.000 e retenção de 11%, a operação é R$ 3.000 × 0,11 = R$ 330. Restariam R$ 2.670 antes de outros descontos. Esta é uma conferência aritmética, não uma indicação de alíquota para qualquer sócio.

| Situação | O que conferir |
| --- | --- |
| Sócio remunerado pelo trabalho | Recibo, base, retenção e informações prestadas pela empresa |
| Mais de um vínculo | Soma das bases do mês e limite previdenciário aplicável |
| MEI | Competência e composição do DAS, sem aplicar a tabela de pró-labore ao boleto |
| Contribuição por conta própria | Categoria e requisitos do plano correspondente |

## Por que o DAS do MEI é diferente?

Na tabela de 2026, a parcela previdenciária de 5% do salário mínimo de R$ 1.621 corresponde a R$ 81,05. Esse valor não é o total universal do DAS: a atividade pode acrescentar outros tributos e há enquadramentos específicos. Confira a ${tabela} e o [Portal do Empreendedor](https://www.gov.br/empresas-e-negocios/pt-br/empreendedor).

## Um mês em atraso encerra a cobertura?

Não automaticamente. A qualidade de segurado pode ser mantida durante um período de graça. O INSS informa, por exemplo, prazo de até 12 meses em hipóteses de cessação de contribuições, com regras de extensão e prazos próprios para outras categorias. A situação de quem continua exercendo atividade remunerada exige análise distinta.

Manutenção da qualidade de segurado, obrigação de recolher, tempo de contribuição e carência não são sinônimos. Não presuma que uma guia em atraso conta para todo benefício. Consulte [qualidade de segurado e prazos do INSS](https://www.gov.br/inss/pt-br/saiba-mais/seus-direitos-e-deveres/qualidade-de-segurado).

## Como tratar uma divergência?

Compare o recibo com o ${extrato}. Se houver diferença, reúna comprovantes, peça à contabilidade a memória do cálculo e confira os canais do INSS antes de recolher novamente. Verifique também eventuais competências abaixo do mínimo.

> **Correção de 15/12/2026:** retiramos a indicação de perda imediata da cobertura, a estimativa antiga do DAS e a comparação indevida entre regimes. Conteúdo informativo; confirme o enquadramento com profissional habilitado.`,
  "dividas-caras-e-baratas-qual-credor-pagar-primeiro": `Priorize as despesas essenciais e identifique consequências urgentes, como perda de moradia ou interrupção de um serviço. Depois, compare o custo de deixar cada dívida aberta pelo mesmo período. O nome da modalidade não basta para escolher a ordem.

## Coloque as propostas na mesma base

Peça o saldo para quitação hoje, o número e valor das parcelas, o custo efetivo total (CET), as tarifas e eventuais garantias. O ${registrato} ajuda a localizar operações bancárias. Confirme valores atuais com os credores.

## Exemplo de duas propostas

Imagine um saldo de R$ 1.000. Sem entrada ou outras despesas, a proposta A cobra quatro parcelas de R$ 280 e a B, quatro de R$ 300, nos mesmos vencimentos.

| Proposta | Total | Diferença para quitar hoje |
| --- | ---: | ---: |
| A | R$ 1.120 | R$ 120 |
| B | R$ 1.200 | R$ 200 |

Se só houver R$ 240 disponíveis no mês, nenhuma das duas cabe. Peça uma alternativa e recalcule o custo total. A comparação é ilustrativa, não uma taxa média de mercado.

## Cheque especial e cartão

Para pessoas físicas e MEIs, a ${bcb} limita os juros remuneratórios do cheque especial a 8% ao mês. Não transfira o percentual para o cartão. Use os encargos do contrato e da fatura e simule o saldo na data em que pretende pagar.

## Antes de fechar

Obtenha a proposta por escrito e confira no canal oficial do credor quem receberá o pagamento. Se sua renda oscila, use o [orçamento do mês mais fraco](/post/dividas-com-renda-variavel/) como teste.`,
};

const extras: Record<string, string> = {
  "como-organizar-o-dinheiro-com-tdah": `Organizar o dinheiro com TDAH (ou com outra neurodivergência que dificulte a rotina financeira) funciona melhor com sistemas externos, lembretes visíveis e regras simples do que com promessas de disciplina. Dificuldades de atenção, de organização e de controle de impulsos podem tornar vencimentos e tarefas financeiras mais difíceis de sustentar todos os meses — e isso não é falta de caráter.

O [Ministério da Saúde](https://www.gov.br/saude/pt-br/assuntos/pcdt/t/transtorno-do-deficit-de-atencao-com-hiperatividade-tdah) explica que o diagnóstico de TDAH é clínico, feito por profissional habilitado, e que o cuidado costuma envolver diferentes estratégias. Este guia não substitui avaliação de saúde: reúne ajustes práticos para reduzir o esforço de lembrar contas e deixar o orçamento mais previsível.

## Por que automatizar ajuda mais do que confiar na memória?

Porque tira da cabeça a tarefa de lembrar datas e troca por uma conferência simples. Cadastre débito automático apenas para contas fixas e previsíveis, como aluguel, luz, água ou internet, e escolha uma data em que o dinheiro já esteja disponível na conta. Antes de ativar, confirme no aplicativo do banco ou no canal oficial do fornecedor o valor, a data e a existência de tarifa.

Se a renda varia, não programe tudo para o dia do salário: deixe alguns dias de margem e mantenha uma reserva para os meses mais fracos. Também vale usar transferências programadas no dia seguinte ao recebimento para separar o dinheiro das contas do saldo livre. Veja outras ideias em [como organizar contas automáticas](/post/como-organizar-contas-automaticas/).

| Recurso | Para que ajuda | O que conferir |
| --- | --- | --- |
| Débito automático de contas fixas | Evita esquecer o vencimento | Data, valor, tarifa e saldo disponível |
| Transferência programada | Separa o dinheiro das contas do gasto livre | Prazo de agendamento e regras do banco |
| Lembrete no celular com alarme | Avisa para conferir o saldo e o pagamento | Um único dia e horário por semana |

## Como montar um orçamento mínimo viável sem planilhas?

O orçamento mínimo viável é a soma do que precisa sair todo mês para manter a casa, a alimentação, o transporte e os compromissos já assumidos. Em vez de anotar cada centavo em uma planilha perfeita, use três blocos visuais: essenciais, compromissos e dinheiro livre. Cores, ícones ou três caixinhas separadas no banco podem substituir colunas que você não vai consultar.

| Bloco do exemplo | Valor com renda líquida de R$ 2.000 | O que entra |
| --- | ---: | --- |
| Essenciais | R$ 1.100 | Moradia, alimentação, transporte, contas de consumo e saúde |
| Compromissos | R$ 300 | Parcelas e dívidas já contratadas |
| Reserva | R$ 250 | Dinheiro separado para imprevistos |
| Livre | R$ 350 | Lazer, compras do dia a dia e pequenos gostos |

Os valores são uma simulação, não percentuais obrigatórios. Se os essenciais e os compromissos já passarem da renda, o problema não se resolve apenas cortando o lazer: revise moradia, transporte, dívidas e possibilidades de aumentar a renda ou dividir custos. Para uma rotina visual, veja [como organizar finanças sem planilhas](/post/como-organizar-financas-sem-planilhas/) e [orçamento estilo RPG](/post/orcamento-estilo-rpg/).

## O que fazer quando o impulso de compra aparece?

Crie uma barreira entre a vontade e o pagamento. Remova os cartões salvos de lojas e aplicativos de entrega, evite cadastrar o cartão de crédito em compras por impulso e deixe só uma quantia pequena na conta do dinheiro livre. Uma regra simples é colocar o item em uma lista de espera e esperar 24 horas antes de comprar; se a vontade passar, o dinheiro continua com você.

Isso não significa proibir qualquer prazer nem transformar cada compra em culpa. O objetivo é escolher o que vale a pena sem comprometer contas essenciais. Se as compras por impulso já viraram dívida, não contrate outro crédito para cobrir o primeiro: use a fatura e os contratos para [listar suas dívidas](/post/levantamento-de-dividas/) e compare propostas antes de negociar. Os juros do rotativo do cartão costumam ser altos, e o limite disponível não é renda.

## E quando a renda muda todo mês?

Monte o orçamento com base no mês mais baixo dos últimos meses, não no melhor. Os meses melhores servem para reforçar a [reserva de emergência](/post/reserva-de-emergencia-morando-sozinho/) e para antecipar contas previsíveis. Se um cliente atrasar, negocie prazos antes de assumir uma parcela nova e avalie se o custo cabe no mês fraco; veja [como pagar dívidas com renda variável](/post/dividas-com-renda-variavel/).

Também vale concentrar o pagamento das contas e o recebimento em poucas contas bancárias. Quanto mais aplicativos e boletos diferentes, maior a chance de um vencimento passar despercebido. Confira se a conta cobra tarifa e se os serviços essenciais atendem ao seu uso; o Banco Central publica orientações sobre [tarifas bancárias](https://www.bcb.gov.br/estabilidadefinanceira/tarifasbancarias).

## Qual rotina semanal funciona melhor?

Reserve 15 minutos, em um dia e horário fixos, para uma única revisão. O objetivo não é refazer as contas, e sim conferir se o sistema está funcionando.

1. Abra o aplicativo do banco e confira o saldo da conta usada para as contas fixas e o do dinheiro livre.
2. Verifique se os débitos automáticos do período foram pagos e se algum valor veio diferente do combinado.
3. Compare o gasto da semana com o teto do bloco livre. Se estourou, ajuste a semana seguinte em vez de punir você mesmo.
4. Anote em um lugar visível o próximo vencimento e o próximo recebimento.
5. Se algum boleto atrasou, consulte o valor atualizado no canal oficial do credor antes de pagar e guarde o comprovante.

Se você esquecer a revisão, retome na semana seguinte sem transformar isso em prova de fracasso. Sistemas financeiros existem para reduzir o esforço mental, não para medir caráter. Quando as dificuldades de atenção, organização ou controle dos impulsos persistirem e prejudicarem trabalho, estudos ou relações, procure uma Unidade Básica de Saúde ou profissional habilitado para avaliação.

## Perguntas frequentes

### Preciso de aplicativo pago para organizar o dinheiro?

Não necessariamente. Muitos bancos oferecem lembretes, débito automático e transferências programadas sem cobrança, mas confira as tarifas e os limites de cada recurso. Se um aplicativo complicado fizer você abandonar a rotina, um lembrete no celular e três caixinhas separadas podem funcionar melhor.

### Como lidar com a culpa por boletos antigos?

Trate o atraso como um problema de processo a ser resolvido, não como falha moral. Separe uma conta por vez, confirme o saldo atualizado no canal oficial do credor, verifique se há acordo possível e registre o que combinou. Depois, ajuste o lembrete ou a automação que falhou para reduzir a chance de repetir.

### Posso pedir ajuda para não esquecer as contas?

Sim. Uma pessoa de confiança pode ajudar com lembretes ou acompanhar a revisão semanal, mas nunca compartilhe senhas, códigos de acesso ou o cartão. Se a dificuldade for constante, um profissional de saúde também pode ajudar a construir estratégias adequadas à sua rotina.`,

  "guardar-dinheiro-casamento-um-ano": `Guardar dinheiro para o casamento em 12 meses exige transformar o custo total em uma parcela mensal que caiba no orçamento dos dois. A conta começa com orçamentos reais de fornecedores, cartório e recepção, e termina com uma margem para imprevistos e uma reserva de emergência separada. Sem esses três números, qualquer meta vira apenas uma intenção.

## Como calcular a meta mensal do casamento em 12 meses?

Some tudo o que será pago até a data da cerimônia e nos meses seguintes: taxa do cartório, buffet, fotografia, decoração, convites, roupas, transporte e eventuais parcelas de fornecedores. Peça proposta por escrito, com data de vencimento, sinal e regras de cancelamento, e confira se o preço inclui os itens que você espera.

Uma margem para imprevistos costuma evitar sustos, mas ela não é uma regra automática. No exemplo abaixo, foi escolhida uma margem de 10% sobre o custo previsto:

| Item do exemplo | Valor |
| --- | ---: |
| Custo previsto de cartório, fornecedores e recepção | R$ 24.000 |
| Margem de 10% para imprevistos (R$ 2.400/ano) | R$ 2.400 |
| Meta total em 12 meses | R$ 26.400 |
| Parcela mensal (R$ 26.400 ÷ 12) | R$ 2.200 |
| Peso na renda líquida conjunta de R$ 8.000 | 27,5% |

A conta mostra o que muita gente esquece: a margem de 10% acrescenta R$ 2.400 ao total, e a meta mensal sobe de R$ 2.000 para R$ 2.200. Em uma renda líquida conjunta de R$ 8.000, isso representa 27,5% do que entra por mês. Os valores são ilustrativos: troque-os pelos seus orçamentos e verifique quanto sobra de fato depois das despesas essenciais.

Se a meta mensal não couber no orçamento, a solução costuma ser reduzir o escopo da festa, adiar a data ou aumentar o prazo de guarda — não financiar a diferença no cartão de crédito. Veja também [erros ao juntar dinheiro para casar](/post/erros-ao-juntar-dinheiro-para-casar/) e [quanto custa casar no civil](/post/quanto-custa-casar-com-dois-salarios-minimos/).

## Onde guardar o dinheiro da festa?

O dinheiro do casamento tem data para sair, então precisa estar disponível e com pouca oscilação perto do vencimento. O primeiro passo é separá-lo da conta corrente do dia a dia, de preferência em uma aplicação ou caixinha identificada só para essa meta. Se o dinheiro fica misturado ao saldo de supermercado, é mais fácil usá-lo sem perceber.

Para um prazo de 12 meses, uma opção conservadora costuma ser a renda fixa com liquidez diária, como poupança ou aplicações pós-fixadas simples. Antes de escolher, compare:

- **Liquidez:** em quanto tempo o dinheiro fica disponível para saque? Há carência ou prazo de resgate?
- **Custos:** existe taxa de administração, taxa de custódia ou tarifa de transferência?
- **Tributação:** como o imposto é cobrado no resgate? No Tesouro Direto e em produtos de renda fixa comuns, o imposto de renda costuma ser regressivo, mas as regras variam conforme o produto.
- **Risco:** depósitos bancários têm cobertura limitada do FGC por CPF e instituição, e nem todo produto é elegível; títulos públicos têm o risco do emissor. Leia as condições antes de aplicar.

Renda variável, como ações, fundos de ações ou criptoativos, pode oscilar bastante em poucos meses. Se o casal não puder adiar a festa nem aceitar perder parte do valor, esse não costuma ser o lugar adequado para o dinheiro do casamento. O [Banco Central](https://www.bcb.gov.br/cidadaniafinanceira) e o [Portal do Investidor](https://www.gov.br/investidor/pt-br) têm materiais introdutórios sobre esses cuidados.

| Opção | Liquidez | O que observar em um prazo de 12 meses |
| --- | --- | --- |
| Conta corrente | Imediata | Facilidade de saque também facilita gastar; rende pouco ou nada |
| Poupança ou renda fixa com liquidez diária | Conforme as regras do produto | Compare taxa, prazo de resgate, tributação e garantias |
| Ações ou fundos de renda variável | Depende do ativo e do mercado | O valor pode cair perto da data da festa |

## Como separar a reserva de emergência do dinheiro da festa?

Reserva de emergência e caixinha do casamento são metas diferentes. A reserva cobre imprevistos como perda de renda, doença ou conserto de urgência e deve continuar disponível depois da festa. Se o casal ainda não tem reserva, uma saída é montar primeiro uma base de emergência ou dividir a poupança mensal entre as duas metas até chegar a um valor mínimo que dê para sustentar sem pânico. O importante é não contar o mesmo dinheiro duas vezes.

Se surgir um imprevisto durante o noivado, use a reserva de emergência em vez de esvaziar o dinheiro da festa — e, se for necessário mexer no valor do casamento, os dois devem decidir juntos se a data muda ou se o escopo diminui. Para calcular sua base, veja [reserva de emergência para quem mora sozinho](/post/reserva-de-emergencia-morando-sozinho/).

## Quais cortes funcionam sem sufocar a rotina do casal?

Cortes radicais costumam durar pouco e terminar em explosão de gastos. Uma abordagem mais sustentável é olhar os extratos dos últimos dois ou três meses, encontrar os gastos recorrentes que pesam e combinar reduções específicas. Em vez de eliminar todo o lazer, mantenha um valor pequeno para saídas simples e concentre o corte no que não traz tanta satisfação.

Se os extratos de um exemplo hipotético mostrarem R$ 400 por mês em delivery e cafés, reduzir essas saídas pela metade libera R$ 200 mensais. Em 12 meses, isso soma R$ 2.400 nominais, sem contar rendimentos — e pode ajudar a cobrir a margem de imprevistos do exemplo anterior. O casal pode combinar limites separados para gastos pessoais e revisar os valores no início de cada mês, sem transformar cada compra em fiscalização. Veja [como dividir despesas do casamento](/post/como-dividir-despesas-casamento-salarios/).

Antes de fechar qualquer contrato, leia as cláusulas de sinal, cancelamento, multa e reajuste. O [Manual dos Noivos do Procon-SP](https://www.procon.sp.gov.br/wp-content/uploads/files/ManualdosNoivos.pdf) orienta consumidores sobre cartórios, fornecedores e cuidados na contratação.

## Como automatizar as transferências sem depender da memória?

Escolham o dia seguinte ao recebimento do salário e programem no banco uma transferência para a aplicação ou caixinha do casamento. Assim o dinheiro sai da conta de gastos antes de virar saldo livre. Confirme se o banco cobra tarifa pelo agendamento e se a transferência exige saldo disponível na data; o Pix costuma ser gratuito para pessoas físicas, mas as regras de agendamento podem variar. Vocês podem usar uma conta conjunta ou duas contas individuais com a mesma regra de transferência — o importante é que as duas pessoas consigam ver o saldo e os comprovantes.

Se uma das pessoas ganha mais, combinem se a contribuição será igual ou proporcional à renda. O acordo precisa caber nos dois orçamentos e ficar registrado de forma simples. Veja [como organizar contas automáticas](/post/como-organizar-contas-automaticas/) e [como automatizar contas fixas de quem mora sozinho](/post/automatizar-contas-fixas-morando-sozinho/).

## O que fazer quando um dos dois fura o combinado?

Conversem com base nos números e sem acusações. Se um gasto não combinado de R$ 300 saiu da conta livre, vejam se foi uma necessidade inesperada ou um impulso, verifiquem quanto falta para fechar o mês e decidam juntos como recompor o valor — reduzindo gastos futuros, usando a reserva de lazer ou revendo a meta. Esconder compras por medo de julgamento costuma dificultar mais o acordo do que o valor em si.

Se o descumprimento se repetir, talvez a meta mensal esteja alta demais ou o combinado não tenha ficado claro. Refaçam a conta com dados reais e ajustem o valor, o escopo ou a data em vez de manter uma cobrança que não funciona.

## Perguntas frequentes

### E se a meta mensal ficar muito acima da renda do casal?

Revejam o custo da festa, a lista de convidados, os fornecedores e o prazo. Adiar a cerimônia para 18 ou 24 meses reduz a parcela mensal, e escolher uma celebração menor pode diminuir o total. Se for preciso financiar alguma parte, compare o Custo Efetivo Total (CET) e o valor total de cada proposta no [explicativo do Banco Central](https://www.bcb.gov.br/estabilidadefinanceira/custoefetivototal) antes de assinar; evitar dívida cara é parte do planejamento.

### Podemos investir o dinheiro do casamento em ações?

Só se o casal puder aceitar oscilações e, se necessário, adiar a festa ou reduzir o padrão. Para uma meta com data marcada em 12 meses, opções conservadoras e líquidas costumam fazer mais sentido, porque o valor precisa estar disponível perto do vencimento. Se a intenção é aprender a investir, use um valor pequeno e separado que não faça falta à festa.

### Como lidar com a pressão da família para fazer uma festa maior?

Apresentem o orçamento real do casal e expliquem com calma que a decisão sobre tamanho e custo é de quem vai pagar. Se alguém quiser contribuir, combinem o valor por escrito e com data, sem contar com dinheiro que ainda não foi confirmado. Uma festa menor e sem dívidas costuma ser melhor do que começar a vida a dois com parcelas que comprometem o orçamento dos dois.`,

  "orcamento-minimo-morar-sozinho-salario": `Morar sozinho com um único salário funciona quando o orçamento mínimo — o custo de manter a casa e a rotina — cabe na renda líquida sem depender do cartão para fechar o mês. A referência de 30% da renda para moradia é uma ideia de planejamento, não uma regra exata nem garantia de que o restante vai caber: o peso de cada despesa muda conforme a cidade, o imóvel, o transporte e o estilo de vida.

Antes de assinar um contrato, some todas as despesas previsíveis e compare com o que você recebe depois dos descontos. [Organizar o primeiro salário](/post/primeiro-salario-como-organizar/) também vale para quem já trabalha há mais tempo.

## O que entra no orçamento mínimo de quem mora sozinho?

Liste os blocos que continuam existindo todos os meses: moradia (aluguel, condomínio e taxas previstas no contrato), alimentação e higiene, contas de consumo (luz, água, gás, internet e celular), transporte, saúde e farmácia, parcelas já contratadas e uma reserva para imprevistos. Lazer e compras pequenas também precisam de um teto, mesmo que modesto, para o orçamento não virar uma dieta impossível de seguir.

| Bloco do exemplo | Valor com renda líquida de R$ 3.000 | Observação |
| --- | ---: | --- |
| Moradia (aluguel + condomínio) | R$ 900 | 30% da renda líquida |
| Alimentação e higiene | R$ 520 | Inclui mercado e itens de casa |
| Contas de consumo e internet | R$ 260 | Luz, água, gás, celular e internet |
| Transporte | R$ 200 | Combustível, ônibus ou aplicativo |
| Saúde e farmácia | R$ 120 | Gasto mensal recorrente |
| Parcelas e dívidas assumidas | R$ 250 | Valor que já sai todo mês |
| Reserva para emergências | R$ 400 | Fica separada do gasto livre |
| Lazer e imprevistos | R$ 350 | Colchão para o que fugir do previsto |

A soma dos valores é R$ 3.000. O exemplo é ilustrativo e será diferente da sua realidade; o importante é preencher cada linha com valores reais do seu extrato, não com percentuais copiados. Se o total passar da renda, corte primeiro o que é supérfluo e renegocie dívidas, mas revise também moradia e transporte, que costumam ser os maiores blocos.

## A regra de 30% para moradia é obrigatória?

Não. Não existe uma regra legal geral que obrigue o aluguel a caber em 30% da renda; o percentual é uma referência usada em educação financeira. Veja como interpretar diferentes faixas:

| Referência de moradia | O que significa na prática |
| --- | --- |
| Até 25% da renda líquida | Sobra mais espaço para as demais contas e para a reserva |
| Até 30% da renda líquida | É uma meta confortável para muitos orçamentos, mas não garante que o restante caiba |
| Acima de 30%, como 40% | Pode acontecer em algumas cidades, mas exige cortar outras despesas ou ter apoio; não é recomendação automática |

Se a renda líquida é R$ 3.000, 30% correspondem a R$ 900. Um imóvel de R$ 1.200 de aluguel mais R$ 300 de condomínio custa R$ 1.500, ou 50% da renda. Nesse cenário sobram R$ 1.500 para alimentação, contas, transporte, saúde, dívidas e reserva — pode ser possível em algumas rotinas, mas é preciso conferir se o restante cobre tudo sem recorrer ao crédito. Morar mais longe para pagar menos aluguel só compensa se o transporte extra e o tempo de deslocamento não anularem a economia.

## Quanto custa o primeiro mês?

O primeiro mês costuma ser mais caro do que os seguintes porque inclui mudança, instalação, itens básicos de casa e a garantia do aluguel. Na caução em dinheiro, o valor fica limitado a três meses de aluguel, conforme a [Lei do Inquilinato (arts. 37 e 38)](https://www2.camara.leg.br/legin/fed/lei/1991/lei-8245-18-outubro-1991-322506-normaatualizada-pl.html); outras modalidades, como fiador ou seguro-fiança, têm custos e regras próprias. Leia o contrato e confirme a garantia antes de pagar.

Some ao caixa de entrada o primeiro aluguel, a caução ou o custo da garantia escolhida, a mudança, a instalação de internet e os utensílios que faltam. Evite pagar qualquer valor antes de visitar o imóvel, conferir os dados de quem o anuncia e verificar a documentação; se a negociação for por imobiliária, peça os dados da empresa e desconfie de pressa exagerada. Veja [o que conferir antes de assinar o aluguel](/post/aluguel-sozinho-o-que-conferir/).

## Como separar contas fixas e variáveis na rotina?

Contas fixas são as que mudam pouco de um mês para o outro, como aluguel e internet. Contas variáveis dependem do consumo, como luz, água, mercado e transporte. Separe-as em dois grupos e use uma conta ou caixinha para os compromissos do mês, transferindo o dinheiro logo após o recebimento. Débito automático e lembretes ajudam a evitar multas, mas não substituem a conferência do saldo: mantenha uma margem para oscilações e confira o extrato pelo menos uma vez por semana. Veja [como automatizar contas fixas](/post/automatizar-contas-fixas-morando-sozinho/) e [como organizar contas automáticas](/post/como-organizar-contas-automaticas/).

## Como montar a reserva morando sozinho?

Calcule quanto custa manter sua rotina essencial por um mês e multiplique pelo número de meses de proteção que você quer ter. Uma reserva não precisa nascer completa: comece com um valor pequeno e automático logo após o recebimento, em uma aplicação separada e de liquidez diária, e aumente aos poucos. O limite do cartão não conta como reserva, e investir dinheiro que será usado em pouco tempo em ativos que oscilam pode fazer falta justamente na emergência. Veja [como calcular a reserva de emergência morando sozinho](/post/reserva-de-emergencia-morando-sozinho/).

## Quais erros mais aparecem no primeiro orçamento?

- **Esquecer custos de entrada e manutenção:** mudança, IPTU quando previsto, pequenos consertos e substituição de itens domésticos cabem no planejamento.
- **Usar o cartão de crédito como renda:** a fatura de um mês reduz o dinheiro do seguinte; se a fatura não cabe no orçamento, corte a compra antes de parcelar e evite o rotativo.
- **Ignorar tarifas bancárias:** confira o extrato e os serviços contratados. O Banco Central orienta sobre [tarifas bancárias](https://www.bcb.gov.br/estabilidadefinanceira/tarifasbancarias) e os serviços essenciais gratuitos.
- **Pagar juros sem comparar propostas:** se já houver dívida, [compare o custo efetivo total e os prazos](/post/dividas-caras-e-baratas-qual-credor-pagar-primeiro/) antes de renegociar; não faça um novo empréstimo para cobrir outro sem conferir se a dívida anterior será encerrada.

## Perguntas frequentes

### Dá para morar sozinho com um salário mínimo?

Depende da cidade e das despesas. Em muitos lugares, a soma de aluguel, condomínio, transporte e alimentação pode consumir boa parte ou até superar um salário mínimo, então faça a conta com valores reais do bairro onde pretende morar. Se o total não couber, considere dividir a moradia, negociar apoio com a família ou buscar programas públicos municipais ou estaduais de habitação e assistência — os critérios variam e precisam ser confirmados nos canais oficiais. Não assuma uma dívida contando com uma renda futura incerta.

### A conta de luz veio muito acima do esperado. O que fazer?

Compare a fatura com os meses anteriores, veja se houve mudança na bandeira tarifária ou no consumo e confira se os aparelhos que mais gastam energia, como chuveiro e ar-condicionado, mudaram de uso. Se houver erro ou dúvida, procure a concessionária antes do vencimento e guarde o protocolo. Reduzir desperdícios ajuda, mas depende da causa: não confie apenas em promessas de economia fácil.

### Como guardar reserva ganhando pouco?

Comece com um valor pequeno que você consiga manter todos os meses, separado logo depois do recebimento, e aumente quando tiver folga. O hábito de guardar uma quantia fixa, mesmo modesta, constrói a base que depois pode ser ampliada. Para o restante, use os blocos essenciais e livres para ver onde há espaço sem sacrificar alimentação, transporte ou contas essenciais; veja [como organizar finanças sem planilhas](/post/como-organizar-financas-sem-planilhas/).`,
};

const praticas: Record<string, string> = {
  "separar-contas-casa-empresa-pro-labore":
    "Exemplo: dos R$ 4 mil recebidos, R$ 1.200 pagam fornecedores e R$ 800 ficam para obrigações e capital de giro. Sobram R$ 2 mil antes de outras despesas. Não trate essa diferença como lucro distribuível.",
  "desconto-no-holerite-salario-liquido": `No holerite, confira separadamente vencimentos, base de contribuição e descontos. A contribuição do empregado é progressiva. Compare cada faixa da competência com a ${tabela} e com o ${extrato}.`,
  "dividas-com-renda-variavel":
    "Em três meses de R$ 2.000, R$ 2.800 e R$ 3.100, simule primeiro o de R$ 2.000. Com R$ 1.750 essenciais e R$ 150 de parcelas, só há R$ 100 antes dos imprevistos. Uma nova prestação de R$ 180 não cabe.",
  "dossie-de-resultados-sem-reunioes":
    "Estruture uma página em quatro linhas: problema, ação, resultado comprovável e pedido. Exemplo: “O prazo era de cinco dias. Reorganizei a triagem. O relatório do trimestre mostra três dias. Podemos avaliar a mudança de escopo?”",
  "cartao-de-credito-primeiro-emprego":
    "Exemplo: fatura com fechamento dia 4 e vencimento dia 11, salário dia 15. O salário desse mês não chega a tempo. Reserve o dinheiro no pagamento anterior e confirme no aplicativo em qual fatura cada compra entrou.",
  "roteiro-de-email-para-pedir-aumento":
    "Modelo: “Olá, [nome]. Depois de assumir [projeto], entreguei [resultado documentado]. Gostaria de conversar sobre uma revisão salarial considerando o novo escopo. Podemos marcar para [data]?” Substitua os campos por fatos que consiga demonstrar.",
  "vergonha-do-nome-negativado-plano-de-acao": `Reserve dez minutos para conferir uma pendência. Consulte o credor por um canal conhecido. Para operações bancárias, confira também o ${registrato}. A consulta não obriga você a aceitar uma proposta.`,
  "como-organizar-contas-automaticas":
    "Programe dois avisos: um para conferir o saldo antes da cobrança e outro para verificar se o pagamento ocorreu. Se faltar dinheiro, confira o status antes de pagar manualmente. Veja [uma alternativa visual sem planilha](/post/como-organizar-financas-sem-planilhas/).",
  "reserva-de-emergencia-pais-idosos":
    "Se o remédio custa R$ 120 todo mês, ele é despesa prevista. Se o transporte extra para uma consulta custou R$ 80, registre o imprevisto separadamente. Use o histórico da própria família para escolher uma meta.",
  "como-responder-contraproposta-chefe-chat":
    "Para pedir prazo: “Obrigado pela proposta. Posso confirmar até sexta depois de avaliar o pacote?” Para negociar: “Podemos rever [ponto]?” Para aceitar: “Confirmo os termos descritos; qual é o próximo passo para formalizar?”",
  "como-abrir-primeira-conta-corrente-gratuita":
    "Solicite a relação de serviços essenciais, verifique limites de saques e extratos e peça o preço de cada operação excedente. Compare com as [informações do Banco Central sobre tarifas](https://www.bcb.gov.br/estabilidadefinanceira/tarifasbancarias).",
  "levantamento-de-dividas": `Use uma linha por dívida: credor, saldo na data, vencimento, CET e canal de atendimento. O ${registrato} não substitui as contas de consumo nem o saldo atualizado de quitação. Depois, [compare os custos das propostas](/post/dividas-caras-e-baratas-qual-credor-pagar-primeiro/).`,
  "orcamento-estilo-rpg":
    "Missão de hoje: verificar três vencimentos. Recompensa: uma pausa sem custo. Se a pontuação gerar pressão, deixe só os estados “falta”, “agendado” e “pago”.",
  "negociar-beneficios-e-folga-por-escrito":
    "Exemplo: “Se o reajuste não é possível agora, podemos avaliar uma folga em [data] e confirmar as condições por escrito?” Uma solicitação negociável não substitui direitos previstos em lei ou acordo coletivo.",
  "aluguel-sozinho-o-que-conferir":
    "Na caução em dinheiro, três meses de aluguel são o limite, não uma taxa obrigatória. Confira a garantia escolhida e a destinação do depósito nos [arts. 37 e 38 da Lei do Inquilinato](https://www2.camara.leg.br/legin/fed/lei/1991/lei-8245-18-outubro-1991-322506-normaatualizada-pl.html).",
  "como-organizar-contas-sem-emocao":
    "Anote o valor sem julgamento, identifique o que motivou a compra e escolha um ajuste pequeno. Sentir frustração não impede essa revisão. Adapte o método à sua rotina.",
  "como-dividir-despesas-casamento-salarios":
    "Se A recebe R$ 3 mil e B recebe R$ 7 mil, as participações são 30% e 70%. Para um sinal de R$ 1 mil, dão R$ 300 e R$ 700. Se a renda variar, recombinem as parcelas futuras antes de assinar.",
  "automatizar-contas-fixas-morando-sozinho":
    "Organize aluguel, condomínio e luz pela data em que o dinheiro entra. Confira o saldo na véspera e o comprovante depois da cobrança. Guarde um canal de atendimento para cada fornecedor.",
  "aposentadoria-para-quem-mora-sozinho": `Compare o ${extrato} com seus comprovantes e use o [simulador oficial do INSS](https://www.gov.br/pt-br/servicos/simular-aposentadoria). A simulação não garante concessão ou valor de benefício.`,
  "como-organizar-financas-sem-planilhas":
    "Use três listas: a pagar, agendado e pago. Além de cores, escreva o estado por extenso. Se preferir áudio, use lembretes falados. Para automatizar a etapa seguinte, veja [como programar boletos](/post/como-organizar-contas-automaticas/).",
  "como-separar-orcamento-casa-e-saude-dos-pais":
    "Mantenha duas colunas: custo da casa e custo do cuidado. Em cada lançamento indique quem pagou, o que será reembolsado e quando. Confira regras do plano nos canais da [ANS](https://www.gov.br/ans/pt-br).",
  "quanto-custa-casar-com-dois-salarios-minimos":
    "O valor não é nacional. Consulte a tabela de emolumentos do Tribunal de Justiça do seu estado e peça orçamento ao cartório. A gratuidade de habilitação, registro e primeira certidão para quem declarar pobreza, sob as penas da lei, está no [art. 1.512 do Código Civil](https://www2.camara.leg.br/legin/fed/lei/2002/lei-10406-10-janeiro-2002-432893-republicacaoatualizada-1-pl.html). Separe a festa dessa conta.",
  "reserva-de-emergencia-morando-sozinho":
    "Exemplo: R$ 2.500 de gastos essenciais por mês correspondem a R$ 7.500 em três meses e R$ 15 mil em seis. Compare com o valor já guardado. Revise [os custos de morar só](/post/aluguel-sozinho-o-que-conferir/) quando renovar o contrato.",
  "reserva-de-emergencia-saude-terceira-idade":
    "Em uma emergência, priorize o atendimento. Para custos previstos, confira cobertura, coparticipação e reembolso no contrato e nos canais da [ANS](https://www.gov.br/ans/pt-br). Registre depois o que precisa ser reposto.",
  "calcular-teto-piso-pro-labore":
    "Se a casa precisa de R$ 2.300 e o caixa permite retirar R$ 1.900, há uma diferença de R$ 400 a resolver. Não altere a base previdenciária por conta própria. Confira [o recibo de pró-labore](/post/inss-pro-labore-quanto-pagar/).",
  "renda-variavel-e-cuidados-com-idosos":
    "Montem uma escala com a conta, a data e quem pode substituir o responsável se o pagamento atrasar. Distingam compras mensais de remédios das despesas inesperadas.",
  "pro-labore-autonomo-fluxo-de-caixa":
    "O extrato bancário não demonstra o lucro da empresa. Antes de transferir uma sobra, confira as obrigações ainda não pagas com a contabilidade. Para o MEI, consulte o [Portal do Empreendedor](https://www.gov.br/empresas-e-negocios/pt-br/empreendedor).",
  "erros-ao-juntar-dinheiro-para-casar":
    "Se ainda faltam R$ 6 mil e há dez meses, a meta conjunta é R$ 600 por mês, sem contar rendimentos. Verifiquem os vencimentos do sinal e dos fornecedores: nem todos aceitam receber na data do casamento.",
};

const roteiros: Record<string, string> = {
  "separar-contas-casa-empresa-pro-labore": `## Como começar sem esperar a renda aumentar

Escolha uma data para passar o dinheiro do trabalho para a casa. Antes dela, separe no extrato os recebimentos de clientes, os gastos profissionais e os pagamentos pessoais. Se usar a mesma conta, mantenha dois controles de saldo. Uma transferência entre contas próprias não é uma nova venda.

| Movimento do exemplo | Caixa do negócio | Dinheiro da casa |
| --- | ---: | ---: |
| Entrada do cliente | + R$ 4.000 | — |
| Pagamento de fornecedores | − R$ 1.200 | — |
| Transferência planejada | − R$ 1.700 | + R$ 1.700 |
| Saldo final, partindo de zero | R$ 1.100 | R$ 1.700 |

Dos R$ 1.100 restantes, R$ 800 já têm destino. A margem até a próxima entrada é de R$ 300. Um pagamento de aluguel pessoal com o cartão da empresa reduziria essa margem mesmo se a fatura só vencesse no mês seguinte.

## E se faltar para a casa?

Liste os vencimentos até o próximo recebimento confirmado. Negocie datas e revise gastos antes de transferir valores destinados a fornecedores. Se a falta se repetir, compare o [piso doméstico com o teto de retirada](/post/calcular-teto-piso-pro-labore/).

Converse com a contabilidade sobre como registrar as retiradas. Entenda primeiro a [diferença entre pró-labore e lucro](/post/pro-labore-autonomo-fluxo-de-caixa/).`,

  "desconto-no-holerite-salario-liquido": `## Por que o depósito não bate com o salário do contrato?

O contrato indica uma remuneração bruta. O pagamento pode cobrir apenas parte do mês de admissão. Confira o período antes de somar horas extras, adicionais e outros créditos. Depois, subtraia os descontos discriminados. Não some as bases de cálculo aos vencimentos.

| Linha de um recibo fictício | Como entra na conta |
| --- | ---: |
| Total de vencimentos | R$ 2.400 |
| Total de descontos, sem o adiantamento | − R$ 280 |
| Adiantamento já recebido | − R$ 600 |
| Depósito no fechamento | R$ 1.520 |

Os R$ 280 são ilustrativos. O total pago em dinheiro no mês foi de R$ 2.120, contando os R$ 600 antecipados. Quem considera apenas o segundo depósito pode achar que sumiram R$ 600.

## Quais valores pedir ao RH?

1. **INSS:** peça a base e os valores por faixa. Aplicar a maior alíquota atingida ao salário inteiro distorce a conta.
2. **IRRF:** confira as deduções, a data do pagamento e as reduções aplicáveis nas [tabelas da Receita Federal de 2026](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026).
3. **Benefícios:** compare transporte, alimentação e plano de saúde com as adesões e as regras da empresa.

Se houver diferença, envie uma pergunta objetiva: “Na competência [mês], a rubrica [nome] descontou [valor]. Podem me informar a base e o período?” Só depois use o líquido confirmado para [dividir o primeiro salário](/post/primeiro-salario-como-organizar/).`,

  "dividas-com-renda-variavel": `## Como transformar recebimentos irregulares em um limite de parcela

Considere o valor líquido depois dos custos do trabalho. Se o seu negócio for sazonal, inclua a baixa temporada. Uma média de três meses bons pode esconder semanas sem nenhuma entrada.

| Etapa | Mês fraco | Mês melhor |
| --- | ---: | ---: |
| Entrada líquida | R$ 2.000 | R$ 2.800 |
| Essenciais e parcelas atuais | R$ 1.900 | R$ 1.900 |
| Depois da nova parcela de R$ 180 | − R$ 80 | R$ 720 |

É preciso resolver o déficit do primeiro cenário sem depender da venda seguinte. Se não houver sobra, peça uma proposta com outra data de início ou reveja o prazo. Uma parcela menor pode aumentar o custo total.

## O que perguntar antes de assinar?

“Minha renda muda a cada mês. Qual é o saldo para quitação hoje? Quanto pagaria com entrada de [valor]? Podem enviar o CET, o total das parcelas e a regra para antecipação?”

Se a proposta envolver uma troca de dívida, confira se a anterior será efetivamente encerrada. Guarde o comprovante e atualize a [lista de credores](/post/levantamento-de-dividas/).

## Como usar o dinheiro extra?

Primeiro, cubra a diferença entre as datas de entrada e os vencimentos. Só então compare o desconto por antecipação com o custo de outras dívidas. Veja [como comparar cartão e cheque especial](/post/dividas-caras-e-baratas-qual-credor-pagar-primeiro/).

> Correção de 15/12/2026: retiramos uma taxa incorreta. Para pessoas físicas e MEIs, o teto dos juros remuneratórios do cheque especial é de 8% ao mês, conforme a ${bcb}.`,

  "dossie-de-resultados-sem-reunioes": `## Como transformar tarefas em evidências

Escolha uma entrega ligada à decisão que você quer obter. Em vez de listar todas as reuniões de que participou, mostre o que mudou para quem usa o serviço. Compare períodos semelhantes e dê crédito às pessoas que contribuíram.

| Pergunta do gestor | Exemplo de resposta |
| --- | --- |
| O que atrasava? | Pedidos chegavam sem os arquivos necessários. |
| Qual foi sua parte? | Preparei o formulário e testei com a equipe. |
| Qual foi o resultado? | O prazo médio caiu de cinco para três dias. |
| Onde conferir? | Relatório interno, abas de abril e maio. |

Antes de atribuir o ganho ao formulário, verifique se o volume ou a equipe mudou. Se não der para separar os efeitos, descreva a mudança observada sem afirmar que uma ação causou todo o resultado.

## Como enviar e conseguir uma resposta

Use um assunto que deixe clara a decisão: “Triagem de pedidos — proposta para a próxima etapa”. Abra com a conclusão e envie um link com permissão de leitura apenas para quem precisa. Remova dados pessoais e exemplos confidenciais.

Feche com uma pergunta que possa ser respondida por escrito. Se o gestor preferir conversar, proponha uma pauta curta baseada no material. Para tratar de remuneração, adapte o [modelo de pedido de aumento](/post/roteiro-de-email-para-pedir-aumento/).`,

  "cartao-de-credito-primeiro-emprego": `## Qual limite posso usar sem comprometer o salário?

Subtraia os gastos essenciais e os compromissos que serão pagos fora da fatura. Do que sobrar, desconte as compras que já entraram ou ainda vão entrar no cartão. Faça a conta para o mês do vencimento.

| Orçamento fictício da fatura | Valor |
| --- | ---: |
| Separado para cartão | R$ 500 |
| Parcela de um curso | − R$ 150 |
| Compras já feitas | − R$ 220 |
| Assinatura ainda não lançada | − R$ 40 |
| Margem para novas compras | R$ 90 |

Uma compra de R$ 240 em três vezes sem juros consumiria R$ 80 desta margem se a primeira parcela entrasse nessa fatura. Os próximos dois meses também começariam com R$ 80 comprometidos. Um limite bancário maior não aumenta a margem.

## O que fazer se a fatura vier acima do previsto?

Confira duplicidades e cobranças desconhecidas pelo canal oficial do emissor. Se o valor estiver certo, veja as opções antes do vencimento. Pagar o mínimo não quita o restante: confira o financiamento do saldo e os encargos informados na fatura.

Compare alternativas pelo custo e pelo prazo. Consulte as [orientações do Banco Central sobre cartão de crédito](https://www.bcb.gov.br/estabilidadefinanceira/cartao) e simule [qual dívida priorizar](/post/dividas-caras-e-baratas-qual-credor-pagar-primeiro/).

No próximo pagamento, [divida o salário](/post/primeiro-salario-como-organizar/) e deixe separado o que já gastou a crédito.`,

  "roteiro-de-email-para-pedir-aumento": `## Que assunto colocar no e-mail?

Use “Revisão salarial — novas responsabilidades em [área]” se o trabalho mudou. Para uma avaliação já prevista, prefira “Ciclo de avaliação — resultados de [período]”. Evite prometer urgência se não existe uma data limite.

## Exemplo completo para adaptar

> Assunto: Revisão salarial após a implantação do atendimento digital
>
> Olá, Ana. Desde abril, além de atender clientes, passei a organizar a escala e treinar as novas pessoas da equipe. No último trimestre, concluímos a migração dos atendimentos. Reuni meus resultados e a divisão das tarefas no documento anexado.
>
> Gostaria de discutir se a remuneração atual acompanha essas responsabilidades. Podemos conversar na terça ou na quinta à tarde? Se preferir, posso enviar os detalhes por escrito.
>
> Obrigada, Joana.

O exemplo é fictício. Se não houver métricas confiáveis, use entregas verificáveis e descreva o que passou a fazer. Um [resumo de resultados em uma página](/post/dossie-de-resultados-sem-reunioes/) pode ajudar mais do que uma longa apresentação.

## Devo citar o valor já na primeira mensagem?

Se houver uma faixa interna conhecida e você puder justificar o pedido, especifique se o valor é bruto e mensal. Se ainda precisar entender os critérios, peça essa informação primeiro. Para definir seu mínimo pessoal, [revise os gastos sem culpa](/post/como-organizar-contas-sem-emocao/); mantenha a justificativa profissional centrada no trabalho.

Se a resposta vier com outra proposta, veja [como pedir prazo pelo chat](/post/como-responder-contraproposta-chefe-chat/).`,

  "vergonha-do-nome-negativado-plano-de-acao": `## Como consultar sem ter de negociar na hora

Abra o site ou aplicativo oficial do órgão de proteção ao crédito que registrou a pendência, como a [Serasa](https://www.serasa.com.br/). Não entre por um link de cobrança recebido por mensagem. O relatório de crédito bancário e o cadastro de inadimplência são consultas diferentes.

Anote só quatro informações: empresa, valor, data e se você reconhece a compra. Feche a tela se precisar. Você já terá feito a primeira parte.

| O que encontrou | Próximo passo |
| --- | --- |
| Não reconheço a empresa | Solicitar a origem e o contrato antes de pagar. |
| Reconheço, mas já paguei | Separar comprovante e pedir conferência com protocolo. |
| Ainda devo | Conferir o saldo atual e o orçamento do mês. |

## Como responder à cobrança

“Quero conferir a origem da pendência. Por favor, enviem o número do contrato, o valor atualizado, as condições de pagamento e o canal para validar a proposta.”

Evite compartilhar senha, código de acesso ou o extrato completo. Se a cobrança estiver errada, registre a contestação pelo canal oficial. Para empresas participantes, existe também o [Consumidor.gov.br](https://www.consumidor.gov.br/).

## Se houver mais de uma dívida

Escolha um segundo momento para [listar as demais pendências](/post/levantamento-de-dividas/). Um desconto grande pode continuar fora do orçamento. Preserve as contas essenciais e compare o total a pagar antes de decidir.`,

  "como-organizar-contas-automaticas": `## Qual boleto escolher para começar?

Escolha um fornecedor conhecido, com valor previsível e data depois de uma entrada habitual. Confira no aplicativo do banco se a cobrança é compatível com débito automático. Um boleto visível na lista do banco não significa que o pagamento já esteja autorizado.

| Etapa | O que registrar |
| --- | --- |
| Antes da adesão | Valor esperado, vencimento e conta de origem |
| Depois da confirmação | A partir de qual fatura vale a autorização |
| No vencimento | Se houve débito, recusa ou processamento pendente |

## E se o banco não pagar?

Abra o histórico de pagamentos e consulte o fornecedor. Algumas cobranças podem ser tentadas novamente; confira antes de emitir uma segunda via. Se a fatura ainda estiver aberta, use o canal oficial para obter o valor atualizado. Depois, anote o motivo da falha.

## Como diminuir o número de notificações

Separe alertas de pagamento de promoções e escolha um único lugar para conferir pendências. Se um som incomodar, teste um aviso visual com o nome da conta e uma ação: “Conferir se a luz foi paga”.

Para pagamentos recorrentes via Pix, confira as autorizações no aplicativo da instituição e as [informações do Banco Central sobre Pix](https://www.bcb.gov.br/estabilidadefinanceira/pix). Ao cancelar um serviço, verifique também a autorização de cobrança.`,

  "reserva-de-emergencia-pais-idosos": `## Como estimar a primeira meta

Com a participação de quem recebe o cuidado, relembrem os últimos gastos inesperados. Uma meta inicial pode cobrir um episódio que já aconteceu. Aumentem o valor aos poucos se houver outros riscos relevantes.

| Simulação de uma semana atípica | Valor |
| --- | ---: |
| Transporte adicional | R$ 80 |
| Material de cuidado não previsto | R$ 100 |
| Ajuda durante a ausência do cuidador | R$ 120 |
| Primeira meta | R$ 300 |

Com R$ 60 já guardados, faltam R$ 240. Se duas pessoas puderem contribuir com R$ 30 cada por mês, seriam quatro meses sem retiradas e sem contar rendimentos. Se a família não puder guardar esse valor, ajuste o prazo.

## Quem precisa ter acesso?

Combinem quem autoriza as despesas, como o dinheiro será acessado à noite ou no fim de semana e onde ficarão os comprovantes. Respeitem a autonomia dos pais. Evitem compartilhar senhas bancárias e dados médicos em grupos de mensagens.

## E se a mesma despesa voltar?

Se o transporte extra se tornou parte do tratamento, transfira a previsão para o [orçamento mensal de saúde](/post/como-separar-orcamento-casa-e-saude-dos-pais/). Recalcule a meta sem esse valor. Veja também [quando usar e como repor a reserva](/post/reserva-de-emergencia-saude-terceira-idade/).`,

  "como-responder-contraproposta-chefe-chat": `## Antes de responder “combinado”

Confira se a mensagem descreve um reajuste permanente, um pagamento único ou um benefício sujeito a condições. Se o gestor disser “consigo mais R$ 300”, pergunte a partir de quando, com que frequência e em qual rubrica.

| Proposta fictícia | Em seis meses, antes de descontos |
| --- | ---: |
| R$ 300 mensais desde o primeiro mês | R$ 1.800 |
| Bônus único de R$ 1.000 | R$ 1.000 |
| R$ 300 mensais só a partir do quarto mês | R$ 900 |

Essa conta compara apenas os pagamentos descritos. Não inclui tributos, reflexos em outras verbas nem condições de elegibilidade. Se houver metas, peça que sejam detalhadas antes de contar com o dinheiro.

## Como pedir uma mudança sem recusar tudo?

“Agradeço o retorno. O novo escopo começa em janeiro, mas o ajuste ficou para abril. Seria possível antecipar a vigência ou combinar uma compensação durante a transição?”

Se receber um não, proponha uma data de reavaliação e pergunte pelos critérios. Veja [como negociar benefícios por escrito](/post/negociar-beneficios-e-folga-por-escrito/).

## Como encerrar a conversa

Resuma o que foi acertado em uma mensagem e peça confirmação pelo canal formal da empresa. Na primeira folha após a mudança, [confira o recibo](/post/desconto-no-holerite-salario-liquido/).`,

  "como-abrir-primeira-conta-corrente-gratuita": `## O que pedir na abertura da conta?

Confirme se o produto é conta corrente de pessoa física, conta de pagamento ou conta-salário. Os nomes aparecem juntos em anúncios, mas as condições podem ser diferentes. Para conta de depósitos à vista de pessoa física, veja os serviços essenciais no art. 2º da [Resolução CMN 3.919](https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo?tipo=Resolu%C3%A7%C3%A3o&numero=3919).

Use esta pergunta no atendimento: “Posso abrir a conta sem pacote pago, usando só os serviços essenciais? Onde vejo os limites e o preço de cada uso adicional?”

## Roteiro para comparar duas contas

| Hábito | O que perguntar |
| --- | --- |
| Recebo salário e pago contas | Existe mensalidade ou condição para isenção? |
| Uso dinheiro em espécie | Onde posso sacar e quanto custa exceder a franquia? |
| Uso cartão | A função crédito é opcional? Há anuidade? |

Uma cesta de R$ 25 ao mês custa R$ 300 em um ano, sem reajuste. Se os serviços extras somarem R$ 8 por mês, pagar pelo uso, nesse exemplo, custa R$ 96 no ano. Faça a conta com o seu histórico.

## Como evitar cobranças que você não queria

Conclua o cadastro no aplicativo oficial, revise seguros e limites oferecidos e guarde o contrato. Ao fazer um [Pix](https://www.bcb.gov.br/estabilidadefinanceira/pix), confirme destinatário e valor antes de autorizar. Depois do primeiro depósito, confira o extrato e [organize os próximos vencimentos](/post/primeiro-salario-como-organizar/).`,

  "levantamento-de-dividas": `## Onde procurar o que ficou de fora

Comece pelos extratos e faturas dos últimos meses. Consulte o [Relatório de Empréstimos e Financiamentos do Banco Central](https://www.bcb.gov.br/meubc/relatorioemprestimofinanciamento) e anote a data-base. Confira também lojas, aluguel, impostos, serviços domésticos e eventuais empréstimos com familiares.

Uma dívida que já foi renegociada pode aparecer nos documentos pelo contrato original e pelo acordo novo. Antes de somar, peça ao credor o número dos contratos substituídos.

## Exemplo de inventário sem dupla contagem

| Registro | Saldo informado | Entra no total? |
| --- | ---: | --- |
| Cartão antigo | R$ 800 | Não, se foi integralmente substituído |
| Acordo do cartão | R$ 680 | Sim |
| Conta de luz atrasada | R$ 140 | Sim |

Se a substituição for confirmada e os dois saldos forem da mesma data, o total é R$ 820. Se houver dúvidas, marque “em conferência” em vez de apagar a linha.

## O que pedir a cada credor

“Preciso do saldo para quitar em [data], com os encargos discriminados. Qual é o prazo desta proposta? Ela encerra quais contratos?” Guarde a resposta e atualize a data da consulta.

Se o valor estiver errado, veja [como contestar uma pendência](/post/vergonha-do-nome-negativado-plano-de-acao/). Se estiver correto, monte o calendário de pagamentos antes de aceitar uma parcela.`,

  "orcamento-estilo-rpg": `## Como montar um quadro de missões financeiras

Pegue uma folha ou use o bloco de notas do celular. Uma missão precisa de uma ação observável e de uma condição de término. “Organizar a vida” não diz onde parar. “Conferir quanto vence até sexta” termina quando você anota um valor.

| Missão | Ação | Como saber se terminou |
| --- | --- | --- |
| Explorar | Abrir as faturas da semana | Datas registradas |
| Preparar | Comparar o total com o saldo | Sobra ou falta calculada |
| Resolver | Pagar ou pedir outra data | Comprovante ou protocolo salvo |

## Como jogar quando falta dinheiro?

Imagine que há R$ 230 disponíveis e contas de R$ 100, R$ 80 e R$ 90. A diferença é de R$ 40. A próxima missão é descobrir quais vencimentos podem mudar e qual seria o custo. Marque o contato como concluído, mas mantenha a conta em aberto.

## Como retomar depois de perder uma semana

Dispense multas fictícias, sequências obrigatórias e recompensas pagas. Recomece pelos vencimentos mais próximos e escolha só uma ação. Se a metáfora de jogo não ajudar, use o [quadro visual sem pontuação](/post/como-organizar-financas-sem-planilhas/).

Para aprofundar a parte de orçamento, consulte o módulo 2 do [Caderno de Educação Financeira do Banco Central, em PDF](https://www.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/Cuidando_do_seu_dinheiro_Gestao_de_Financas_Pessoais/caderno_cidadania_financeira.pdf). A adaptação em missões é uma sugestão do Pauta.`,

  "negociar-beneficios-e-folga-por-escrito": `## O que pedir quando não há orçamento para aumento

Pergunte se a restrição é de prazo, de faixa salarial ou de política interna. A resposta define o próximo pedido: um dia de trabalho remoto, um curso ligado à função ou uma folga negociada. Escolha uma prioridade e indique como o trabalho será coberto.

| Alternativa | Ponto a confirmar |
| --- | --- |
| Folga pontual | Data, remuneração e eventual compensação de horas |
| Trabalho remoto | Frequência, equipamentos e duração do acordo |
| Curso | Custo coberto, horário e condições de reembolso |

## Como calcular o efeito no bolso

Suponha que cada ida ao escritório custe R$ 20 de transporte do seu bolso. Quatro dias remotos evitariam R$ 80 em deslocamentos. Se o gasto adicional em casa for de R$ 30, a diferença será R$ 50. Refaça a conta se o benefício de transporte mudar.

## Modelo para retomar a negociação

“Podemos testar uma sexta-feira remota por semana durante dois meses? Mantenho o atendimento no horário normal e envio um resumo das entregas. Ao final, podemos avaliar o formato e rever o pedido salarial?”

Combine a formalização com o RH antes de mudar a rotina. Para a conversa seguinte, organize um [dossiê curto de resultados](/post/dossie-de-resultados-sem-reunioes/) e uma [mensagem de acompanhamento](/post/roteiro-de-email-para-pedir-aumento/).`,

  "aluguel-sozinho-o-que-conferir": `## Quanto preciso ter para pegar as chaves?

Some o que ficará imobilizado na garantia ao frete, às instalações e aos pagamentos do primeiro ciclo. Peça a data da primeira cobrança e confira se o valor será proporcional ao período de uso.

| Exemplo | Entrada | Por mês |
| --- | ---: | ---: |
| Caução equivalente a dois aluguéis | R$ 2.000 | — |
| Frete e instalações | R$ 450 | — |
| Aluguel | — | R$ 1.000 |
| Condomínio ordinário e contas | — | R$ 420 |

Nesse cenário, reserve R$ 2.450 para a entrada e R$ 1.420 para o primeiro ciclo mensal, além de alimentação e transporte. A caução não é aluguel antecipado. Pergunte como será comprovado o depósito e em que condições ocorrerá a devolução.

## Pontos para conferir na minuta

1. Quem está autorizado a alugar o imóvel e a receber pagamentos?
2. Qual é a garantia? A lei veda exigir mais de uma modalidade no mesmo contrato.
3. Qual é o índice de reajuste, a data de aplicação e a regra de saída antecipada?
4. Quais cobranças de condomínio e IPTU aparecem no boleto? Confira a separação entre despesas ordinárias e extraordinárias.

## Como fazer a vistoria

Teste tomadas, torneiras, descargas e fechaduras. Fotografe infiltrações, registre os medidores e envie divergências por escrito no prazo combinado. Depois da mudança, [organize os vencimentos da casa](/post/automatizar-contas-fixas-morando-sozinho/).`,

  "como-organizar-contas-sem-emocao": `## O que olhar primeiro no extrato?

Escolha os últimos sete dias e marque uma compra que chamou a atenção. Troque “gastei demais” por uma pergunta que possa responder: o valor estava previsto? A cobrança é recorrente? O que acontecia quando comprei?

| Registro | Contexto | Experimento para a próxima semana |
| --- | --- | --- |
| Duas entregas de R$ 30 | Cheguei tarde do trabalho | Deixar uma refeição pronta |
| Assinatura de R$ 25 | Esqueci o fim do teste | Verificar a renovação |
| Transporte extra de R$ 20 | Perdi o último ônibus | Reservar margem para esse horário |

Esses R$ 105 não são automaticamente uma economia possível. Se uma refeição feita em casa custa R$ 12 e substitui uma entrega de R$ 30, a diferença é R$ 18. Se a alternativa não couber na sua rotina, mantenha a despesa prevista.

## Como saber se a mudança ajudou?

Na semana seguinte, compare dinheiro gasto, tempo necessário e esforço. Um método que custa horas para manter pode não compensar. Se revisar tudo for cansativo, comece pelas assinaturas, uma por vez.

Ao terminar, anote uma ação com data. Para acompanhar sem cálculos diários, use a [rotina visual de contas](/post/como-organizar-financas-sem-planilhas/) ou o [quadro de missões](/post/orcamento-estilo-rpg/).`,

  "como-dividir-despesas-casamento-salarios": `## Meio a meio ou proporcional: quanto cada um paga?

Dividam a renda líquida de cada pessoa pela soma das duas rendas. Multipliquem o resultado pelo valor da despesa compartilhada. Para um buffet de R$ 5.000 e renda conjunta de R$ 10.000, a diferença fica assim:

| Forma de dividir | A, renda de R$ 3.000 | B, renda de R$ 7.000 |
| --- | ---: | ---: |
| Meio a meio | R$ 2.500 | R$ 2.500 |
| Proporcional | R$ 1.500 | R$ 3.500 |
| Restante após sinal proporcional de R$ 1.000 | R$ 1.200 | R$ 2.800 |

Na divisão proporcional, cada pessoa compromete metade de uma renda mensal com o buffet inteiro. Isso ainda pode ser demais. Verifiquem quanto sobra depois das contas essenciais e em quantos meses o pagamento precisa ser feito.

## E se uma pessoa já pagou o sinal inteiro?

Se A antecipou R$ 1.000, faltam R$ 500 da parte de A e R$ 3.500 da parte de B. Aplicar 30% e 70% novamente sobre o saldo sem descontar o adiantamento de A faria a primeira pessoa pagar a mais.

## Quando vale ajustar a proporção?

Se alguém sustenta dependentes ou tem despesas médicas, comparem também a renda disponível após esses compromissos. Registrem o acordo e a data de revisão. Antes de fechar o buffet, [confiram as despesas do civil](/post/quanto-custa-casar-com-dois-salarios-minimos/).`,

  "automatizar-contas-fixas-morando-sozinho": `## Como distribuir os vencimentos pelo mês

Escreva primeiro o dia em que a renda costuma cair. Abaixo, marque cada conta com valor, vencimento e forma de pagamento. Se o salário entra no quinto dia útil, não presuma que ele cairá sempre no dia 5 do calendário.

| Exemplo com salário confirmado no dia 8 | Ação |
| --- | --- |
| Aluguel no dia 5 | Reservar no pagamento do mês anterior |
| Internet no dia 12 | Conferir o valor antes de autorizar |
| Energia no dia 18 | Comparar consumo e conferir a baixa |

Quando o vencimento puder mudar, peça ao fornecedor uma simulação da primeira fatura depois da troca. Um período maior ou menor de consumo pode mudar o valor.

## Quanto deixar na conta de pagamento?

Com R$ 1.100 de aluguel, R$ 250 de condomínio e R$ 180 de energia estimada, o total é R$ 1.530. Se no mês mais caro a energia chegou a R$ 260, simule também R$ 1.610. O limite do banco não entra nesse saldo.

## Antes de trocar de banco

Confirme onde a próxima fatura será debitada, registre a autorização nova e acompanhe a antiga até o encerramento. Veja [como evitar pagamentos em duplicidade](/post/como-organizar-contas-automaticas/) e atualize a [reserva de quem mora só](/post/reserva-de-emergencia-morando-sozinho/).`,

  "aposentadoria-para-quem-mora-sozinho": `## Quanto custaria manter a casa sem o salário?

Monte uma conta em reais de hoje. Separe gastos que devem continuar, os que podem cair e os que ainda são incertos. Mesmo sem outras pessoas na casa, aluguel e condomínio não desaparecem quando a renda muda.

| Exemplo mensal | Valor |
| --- | ---: |
| Moradia e serviços | R$ 1.450 |
| Alimentação e transporte | R$ 750 |
| Saúde e apoio em casa | R$ 350 |
| Manutenção e despesas anuais divididas por 12 | R$ 150 |
| Total | R$ 2.700 |

Se a renda líquida disponível fosse de R$ 2.200, faltariam R$ 500 por mês. Essa diferença não é uma indicação de quanto investir hoje. Prazo, inflação, custos e duração das retiradas mudam o cálculo.

## Como verificar os períodos trabalhados

Confira vínculos, datas e remunerações no extrato. Para um período ausente, separe carteira de trabalho, recibos e guias. Pergunte ao INSS qual documento apresentar para o seu caso. Refazer uma simulação com dados digitados não corrige o cadastro oficial.

## O que rever uma vez por ano

Atualize a estimativa de moradia, compare o gasto real com saúde e revise a rede de apoio para períodos de recuperação. Mantenha uma [reserva para despesas imediatas](/post/reserva-de-emergencia-morando-sozinho/) separada do planejamento de longo prazo.`,

  "como-organizar-financas-sem-planilhas": `## Um quadro que cabe na tela do celular

Abra uma nota e crie uma linha para cada vencimento até a próxima entrada de dinheiro. Escreva o nome, a data e o valor. Use um calendário se preferir visualizar as próximas semanas. Não é preciso registrar cada compra para começar.

| Estado | Conta | Próxima ação |
| --- | --- | --- |
| A pagar | Internet, dia 12, R$ 90 | Conferir a fatura |
| Agendado | Energia, dia 15, R$ 130 | Confirmar a saída no extrato |
| Pago | Telefone, dia 8, R$ 40 | Guardar comprovante |

## Como saber quanto posso gastar hoje?

Partindo de R$ 600 na conta depois do pagamento do telefone, reserve R$ 220 para internet e energia. Se ainda precisa de R$ 250 para comida e transporte, restam R$ 130 até o próximo recebimento. Não desconte o telefone novamente.

## Como retomar se a lista ficou para trás?

Confira primeiro o saldo e as últimas saídas. Risque o que já foi pago e procure o vencimento mais próximo. Não é preciso reconstruir o mês inteiro. Se tiver dificuldade para começar, experimente [uma missão por vez](/post/orcamento-estilo-rpg/). Para um método mais detalhado, consulte o [caderno de orçamento do Banco Central](https://www.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/Cuidando_do_seu_dinheiro_Gestao_de_Financas_Pessoais/caderno_cidadania_financeira.pdf).`,

  "como-separar-orcamento-casa-e-saude-dos-pais": `## Como dividir uma compra que atende às duas casas

Em uma compra de R$ 260, R$ 190 foram mantimentos da sua casa e R$ 70 foram itens de cuidado dos seus pais. Guarde um único comprovante, mas registre duas linhas. Use o mesmo identificador para localizar a nota.

| Despesa do exemplo | Casa | Cuidado |
| --- | ---: | ---: |
| Mercado | R$ 190 | R$ 70 |
| Transporte para consulta | — | R$ 50 |
| Energia da casa | R$ 140 | — |
| Total | R$ 330 | R$ 120 |

## Como tratar o dinheiro que a família vai devolver

Se uma irmã combinou devolver metade dos R$ 120, registre R$ 60 a receber. Enquanto a transferência não entrar, a saída da sua conta continua sendo R$ 450. Depois da devolução, o custo pessoal cai para R$ 390. O custo total da família continua o mesmo.

## Como fechar o mês

Compare o que se repetirá no mês seguinte com o valor que cada pessoa consegue assumir. Compartilhe apenas os valores necessários, respeitando a privacidade dos pais. Se houver coparticipação cobrada com atraso, lance a estimativa como pendência e substitua pelo valor definitivo quando chegar.

Separe gastos inesperados em uma [reserva para os pais](/post/reserva-de-emergencia-pais-idosos/). Para quem trabalha por conta própria, veja o [plano para meses de renda baixa](/post/renda-variavel-e-cuidados-com-idosos/).`,

  "quanto-custa-casar-com-dois-salarios-minimos": `## Dois salários mínimos dão direito à gratuidade?

O artigo citado não fixa esse valor como corte automático. A celebração civil é gratuita. Para os demais atos, pergunte ao registro civil como apresentar a declaração prevista em lei, quais documentos levar e o que está incluído. Serviços opcionais podem ter custos próprios.

Em 2026, dois salários mínimos de R$ 1.621 somam R$ 3.242 antes de descontos. Consulte a ${tabela}. O que cabe na cerimônia depende da renda líquida e das contas já assumidas.

## Quanto separar por mês?

Peçam ao cartório um orçamento discriminado. Chamem o total confirmado de C. Somem transporte, documentos adicionais e os itens que realmente querem contratar. Subtraiam o que já foi guardado.

| Cenário hipotético | Despesa além de C |
| --- | ---: |
| Apenas transporte | R$ 80 |
| Transporte e almoço de R$ 35 para dez pessoas | R$ 430 |
| Mesma opção com mais cinco convidados | R$ 605 |

Se a gratuidade cobrir todos os atos necessários e o casal escolher a segunda opção, guardar R$ 86 por cinco meses cobre R$ 430. Com custos cartorários, some C antes de dividir pelo prazo.

## Antes de reservar a recepção

Confirme a data possível, a validade dos documentos e a política de cancelamento dos fornecedores. Se as rendas forem diferentes, [calcule a divisão proporcional](/post/como-dividir-despesas-casamento-salarios/).`,

  "reserva-de-emergencia-morando-sozinho": `## O que incluir no custo de um mês sem salário?

Considere despesas que continuariam mesmo depois de cortar os gastos opcionais. Inclua o que hoje é pago com benefícios do emprego, como alimentação, se essa cobertura puder terminar. Distribua despesas anuais pelos meses em que será preciso juntar dinheiro.

| Exemplo mensal | Valor |
| --- | ---: |
| Aluguel e condomínio | R$ 1.200 |
| Energia, água e comunicação | R$ 280 |
| Alimentação | R$ 600 |
| Saúde e transporte | R$ 300 |
| Compromissos que continuam | R$ 120 |

## Como escolher entre três e seis meses?

Esses prazos são cenários, não uma exigência. Estime quanto tempo levaria para repor a renda, quem poderia ajudar e quais contas seriam difíceis de reduzir. Se trabalha por projeto, simule o intervalo entre perder um cliente e receber pelo novo trabalho.

Com R$ 2.000 já guardados e uma meta de R$ 7.500, faltam R$ 5.500. Com depósitos de R$ 250 mensais, seriam 22 meses sem retiradas nem rendimentos. Uma primeira etapa menor pode ser cobrir só o próximo aluguel.

## Como testar se o dinheiro estará disponível?

Verifique o prazo de resgate, horários, limites de transferência, custos e risco de perda. Simule a necessidade de pagar um reparo no sábado à noite. Para organizar as parcelas mensais, consulte [o calendário de contas fixas](/post/automatizar-contas-fixas-morando-sozinho/).`,

  "reserva-de-emergencia-saude-terceira-idade": `## Como decidir de onde tirar o dinheiro?

Use três perguntas financeiras: a despesa estava prevista? Há dinheiro separado para ela? Esperar pelo reembolso deixaria alguma conta essencial descoberta? A urgência clínica deve ser definida pela equipe de saúde.

| Situação | Como registrar |
| --- | --- |
| Medicamento de uso contínuo | Valor mensal no orçamento |
| Transporte inesperado após atendimento | Retirada extraordinária, se necessária |
| Procedimento agendado | Estimativa de custo e data para reservar |
| Reembolso em análise | Valor a receber, separado do saldo |

Uma consulta que já estava agendada também pode exigir a reserva se o custo mudar e não houver outra forma de pagar. A classificação serve para planejar a reposição, não para adiar cuidados.

## E se o plano reembolsar só parte?

Exemplo: saíram R$ 850 da reserva. O plano devolveu R$ 500. Ao devolver esse dinheiro à reserva, ainda faltam R$ 350. Com R$ 70 por mês, a recomposição leva cinco meses, sem considerar outros movimentos. Guarde protocolo e comprovantes.

## Quando mudar o orçamento da família?

Se o gasto passou a ser recorrente, compare os últimos meses e inclua uma nova linha no [orçamento de cuidados](/post/como-separar-orcamento-casa-e-saude-dos-pais/). Reavalie a [meta da reserva](/post/reserva-de-emergencia-pais-idosos/) com quem contribui.`,

  "calcular-teto-piso-pro-labore": `## Como calcular o piso doméstico?

Some as despesas essenciais da família e desconte outras rendas líquidas confiáveis. Se a casa custa R$ 3.100 e outra renda cobre R$ 800, a necessidade é de R$ 2.300. Esse piso é um dado de planejamento, não um mínimo legal de pró-labore.

## Como estimar o teto do caixa?

Use o saldo efetivamente disponível e as entradas já recebidas, sem contar uma venda duas vezes. Liste as obrigações até o próximo recebimento seguro.

| Caixa no mês fraco | Valor |
| --- | ---: |
| Disponível antes das saídas | R$ 5.000 |
| Custos operacionais | − R$ 2.000 |
| Obrigações já provisionadas | − R$ 600 |
| Margem para manter o negócio | − R$ 500 |
| Teto de desembolso restante | R$ 1.900 |

Ainda é preciso conferir encargos e retenções da retirada. O líquido que chega à família pode ser menor. Não confunda teto de caixa com teto previdenciário ou lucro.

## O que fazer quando o piso supera o teto?

Refaça a conta por semana para distinguir um atraso de cliente de um déficit recorrente. No primeiro caso, negocie datas; no segundo, reveja custos, preços e capacidade de atendimento. Compare o resultado com a contabilidade antes de formalizar a remuneração. Veja [como separar as duas contas](/post/separar-contas-casa-empresa-pro-labore/).`,

  "renda-variavel-e-cuidados-com-idosos": `## Como saber quanto assumir todo mês?

Use como referência uma renda líquida baixa que já ocorreu, descontados os custos do trabalho. Subtraia o necessário para a própria casa. Se sobrarem R$ 300 e os gastos regulares dos pais forem de R$ 450, há R$ 150 a combinar com a família antes dos imprevistos.

| Conta do exemplo | Valor | Alternativa se o cliente atrasar |
| --- | ---: | --- |
| Farmácia | R$ 210 | Antecipar a compra com ajuda combinada |
| Transporte | R$ 90 | Organizar carona, se for adequada |
| Apoio em casa | R$ 150 | Acionar quem assumiu a segunda parte |

## O que fazer no mês de renda maior?

Antes de aumentar a contribuição fixa, confira o próximo intervalo sem recebimentos. Se uma nota será paga só em 45 dias, reserve o que vence nesse meio-tempo. Registre separadamente o valor para despesas inesperadas na [reserva de emergência dos pais](/post/reserva-de-emergencia-pais-idosos/).

## Como pedir ajuda sem expor detalhes de saúde?

“Até dia 10 consigo cobrir R$ 300. Faltam R$ 150 para os cuidados deste mês. Alguém consegue assumir esse valor ou uma das tarefas de transporte? Podemos rever o combinado no dia 20?”

Confirmem se a ajuda é contribuição ou adiantamento. Registrem a devolução apenas se ela tiver sido combinada. Veja [como organizar os reembolsos](/post/como-separar-orcamento-casa-e-saude-dos-pais/).`,

  "pro-labore-autonomo-fluxo-de-caixa": `## Qual é a diferença na prática?

Pró-labore remunera o trabalho do sócio na empresa. Lucro é o resultado positivo apurado após considerar receitas, custos e despesas do período. O caixa mostra o dinheiro disponível em uma data. Os três números podem ser diferentes.

| Situação | O que muda |
| --- | --- |
| Cliente adianta uma parcela | Entra dinheiro, mas há uma entrega futura |
| Sócio trabalha na operação | É preciso tratar a remuneração pelo trabalho |
| Empresa apura resultado positivo | A contabilidade verifica se há lucro disponível para distribuição |

## Por que um mês com vendas pode terminar sem dinheiro?

Imagine uma venda de R$ 5.000 com recebimento em duas etapas. Entraram R$ 2.000 e o restante só chega no mês seguinte. Se os materiais custam R$ 1.500 à vista, sobram R$ 500 dessa entrada antes das demais despesas. Retirar com base nos R$ 5.000 deixaria contas sem cobertura.

## O que levar à contabilidade?

Separe extratos, notas, datas de recebimento e despesas do negócio. Peça a apuração do resultado e a identificação da natureza de cada transferência. Quem presta serviços como pessoa física não deve aplicar automaticamente as regras de um sócio de empresa.

Veja o [art. 4º da Lei 10.666](https://www2.camara.leg.br/legin/fed/lei/2003/lei-10666-8-maio-2003-496649-normaatualizada-pl.html) e [como conferir a contribuição no recibo](/post/inss-pro-labore-quanto-pagar/).`,

  "erros-ao-juntar-dinheiro-para-casar": `## Primeiro erro: dividir pela data da festa

Imagine que um fornecedor exige R$ 1.800 em dois meses. Se o casal guardar R$ 600 por mês, terá R$ 1.200 quando o sinal vencer. Faltam R$ 600, mesmo que a meta final pareça viável. Antes de assinar, renegociem o sinal ou escolham uma opção mais barata.

## Segundo erro: usar o salário bruto como disponibilidade

Façam a conta depois dos descontos e dos compromissos individuais. Para a meta mensal de R$ 600, comparem duas possibilidades:

| Critério | Pessoa A | Pessoa B |
| --- | ---: | ---: |
| Partes iguais | R$ 300 | R$ 300 |
| Participações de 40% e 60% | R$ 240 | R$ 360 |

Se uma das partes não couber, revejam prazo e custo em conjunto. Usem a [divisão proporcional das despesas](/post/como-dividir-despesas-casamento-salarios/) para descontar o que já foi adiantado.

## Terceiro erro: contar duas vezes com a mesma reserva

Dinheiro destinado à mudança ou à perda de renda não pode cobrir ao mesmo tempo o saldo do buffet. Criem uma lista separada com os [custos do casamento civil](/post/quanto-custa-casar-com-dois-salarios-minimos/), os gastos da festa e o que deve continuar disponível depois.

Confiram uma vez por mês o saldo, os pagamentos feitos e o próximo prazo. Guardem comprovantes acessíveis às duas pessoas.`,
};

export function revisarConteudo(slug: string, original: string) {
  if (Object.hasOwn(extras, slug)) return extras[slug]!;
  if (Object.hasOwn(textos, slug)) return textos[slug]!;
  if (Object.hasOwn(praticas, slug) && Object.hasOwn(roteiros, slug))
    return `${praticas[slug]}\n\n${roteiros[slug]}`;
  return original;
}
