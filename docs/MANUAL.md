# Manual de utilização

## Produto, tamanho, cor e foto

Um produto representa o modelo comercial. Uma variante representa a combinação de tamanho e cor que possui seu próprio SKU e estoque. Exemplo: o mesmo modelo pode ter preta M, preta G e branca M; vender uma preta G não altera as demais variantes.

1. Produtos e estoque → Produto: informe nome. Marca, modelo, tecido e descrição são opcionais.
2. Tamanho / cor: selecione produto, defina SKU, cor, tamanho e preço.
3. Catálogo e fotos → Anexar fotos: selecione o produto e o arquivo original. As fotos são do modelo; nesta versão não há associação exclusiva de uma foto a determinada cor.
4. Editar produto altera descrição e nome. Editar variante altera preço para vendas futuras. Vendas anteriores mantêm o preço registrado.

As fotos não são geradas nem retocadas pelo sistema. O catálogo mostra todas as fotos do produto em uma galeria horizontal. Não há fotos artificiais pré-carregadas. Remoção e reordenação de fotos ainda não têm interface.

## Comprar e receber

Registre compra com múltiplos itens e quantidade por variante. Frete, adicionais e desconto são rateados pela quantidade, com conservação dos centavos. A compra fica a receber e a pagar, salvo pagamento explícito no formulário. O pagamento exige caixa não alocado suficiente.

Receber permite informar quantidades parciais. Se vierem 8 de 10 peças, informe 8: as duas restantes continuam pendentes e não podem ser vendidas. Repetir a mesma solicitação não duplica a entrada; após recebimento completo, outra entrada é rejeitada.

Não há cancelamento de compra ou correção integral da compra recebida na interface desta versão. Não use um ajuste de inventário como correção de caixa: ele não altera o pagamento da compra.

## Materiais com preço ainda desconhecido

Cadastre caixa, adesivo, papel seda e demais materiais. Cada receita define consumo por pedido ou por unidade. Preço de pacote é referência para simulação, não o custo histórico do estoque.

Na compra de materiais, marque que os custos individuais são desconhecidos e informe o total. Na versão atual esse total deve incluir o frete e os adicionais. Após receber, os materiais ficam disponíveis para consumo, porém o resultado econômico fica **A apurar** quando consumir custos desconhecidos.

Use Distribuir custos para informar o total por material, somando o total da compra. Os totais por item precisam ser divisíveis pela quantidade em centavos nesta versão. Por exemplo, os custos individuais de adesivos e papel não são inferidos dos R$ 110 informados no projeto. A correção é auditada e atualiza a visão gerencial dos consumos, sem criar outro desembolso.

## Vender e marcar a peça vendida

Na linha da variante, clique Registrar venda. O tamanho já estará selecionado. Confira quantidade e preço; adicione outras peças se necessário. Cliente é opcional. Informe o que realmente recebeu — zero significa pagamento pendente.

O formulário sugere uma caixa e um adesivo por pedido e papel seda por camiseta, conforme a receita cadastrada. Os consumos podem ser ajustados antes de confirmar. Uma venda com duas camisetas pode usar uma caixa.

A confirmação registra o pedido, consome os lotes e materiais, lança recebimentos e preserva o responsável pela operação. Falta de estoque ou embalagem cancela toda a transação. Não há estoque negativo.

As colunas mostram quantidades recebidas por compra, disponíveis, vendidas líquidas de devoluções integrais e reservadas. Perdas e ajustes aparecem no relatório de movimentações.

## Reserva e recebimento posterior

Marcar Somente reservar tira as peças da disponibilidade e identifica o estoque reservado, sem faturamento, entrada em caixa ou embalagem. Concluir a reserva confirma a venda e aplica a receita de materiais. Cancelar a reserva libera as peças.

Vendas confirmadas com saldo pendente têm a ação Receber. Registre pagamentos parciais ou o saldo completo. O recebimento não gera faturamento novamente.

## Devolução

A ação atual devolve o pedido inteiro. Confirme que todas as peças voltaram aptas ao estoque e que o valor recebido foi reembolsado. Embalagens não retornam automaticamente; marque recuperação somente se todas forem reutilizáveis. Taxas já pagas continuam como custo. Não use esta ação para uma devolução de apenas uma peça em pedido múltiplo.

Troca parcial ou troca direta de tamanho não está implementada. Para casos que não correspondam a uma devolução integral real, aguarde o fluxo apropriado; não crie uma reversão fictícia para contornar a limitação.

## Caixa e resultado

Aporte é dinheiro dos proprietários, não venda. Compra não consumida permanece em estoque. O resultado usa mercadorias e materiais consumidos, taxas, tributos informados, perdas e despesas operacionais. Recebimento pendente não é dinheiro no caixa.

Reservas virtuais são parcelas do saldo, não dinheiro adicional. Transferências entre elas não geram lucro. A proteção para reposição é conservadora: acumula o custo das mercadorias das vendas ativas e não libera automaticamente esse valor após recompras; isso pode limitar retiradas além do necessário, nunca liberar mais caixa por conta dessa regra. O refinamento dessa regra está no backlog.

Retiradas são limitadas por caixa livre, lucro conhecido após recebíveis pendentes e percentual da estratégia, considerando retiradas anteriores. A fase 1 começa com retirada zero e reinvestimento de 100%. Percentuais sugeridos para outras fases são ajustados manualmente. Não há distribuição automática de lucro.

## Simulador

O simulador usa caixa, reservas, obrigações, custos, frete fixo ou por unidade e pacotes de materiais. Os valores podem ser substituídos por hipóteses. Ele calcula capacidade até o limite de 10.000 peças, cenários de 50%, 75% e 100% de escoamento e permite salvar a simulação.

Preços zero em materiais que precisam ser repostos limitam a capacidade ao estoque existente; não são tratados como reposição gratuita. Custos históricos em branco impedem estimar lucro. A simulação considera embalagem individual por camiseta; combinações de várias peças na mesma caixa devem ser avaliadas manualmente. O botão de exemplo só muda o caixa, reservas e obrigações, preservando os materiais visíveis.

## Compartilhar catálogo

Configure o número de WhatsApp com DDI e DDD. Visualizar catálogo abre apenas os dados destinados aos clientes: nome, descrição, fotos, preço e tamanhos/cor disponíveis. Não inclui custo, fornecedores, compradores, margem ou movimentos financeiros.

Baixar catálogo gera HTML com as imagens incorporadas. Envie esse arquivo ou salve a página como PDF pelo navegador. A cópia exportada não se atualiza após a venda: exporte novamente. O catálogo ao vivo local lê o estoque atualizado quando a página é recarregada, mas não possui endereço público ainda.

## Relatórios e conservação

CSV usa ponto e vírgula, UTF-8 e centavos inteiros. Os filtros de data de criação são UTC nesta versão, explicitados na tela; o dashboard mostra o histórico completo. JSON permite inspeção dos registros relacionais, sem senhas e sessões. Para uma cópia restaurável de tudo, incluindo imagens, execute `npm run backup`.
