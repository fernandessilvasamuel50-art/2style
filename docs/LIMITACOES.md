# Limitações conhecidas e manutenção

Esta lista delimita o resultado real, sem declarar todo o projeto original concluído.

- Não existe implantação online ou link público. O acesso sem senha é local. O catálogo exportado é um retrato do momento, não uma página automaticamente sincronizada na internet.
- A autenticação ficou desligada por solicitação. No modo local não se identifica qual dos dois proprietários fez cada ação; a origem é o usuário interno.
- Não há troca direta de tamanho, devolução parcial ou recuperação parcial de embalagens. A devolução integral exige todas as peças aptas a retornar.
- Compras confirmadas não têm cancelamento/retificação/estorno de fornecedor pela interface. O assistente cria compras estimadas editáveis antes de confirmar, mas não oferece edição posterior de todos os seus valores.
- O resultado com custo desconhecido é A apurar. O valor conhecido de estoque não inclui o valor monetário não distribuído de materiais; não deve ser interpretado como avaliação patrimonial completa.
- A métrica de estoque a custo considera lotes disponíveis, não o custo das unidades reservadas, mostrado separadamente apenas em quantidade.
- A proteção de capital de reposição soma o CMV das vendas ativas e não abate automaticamente as recompras. É conservadora e pode reduzir o lucro liberado. Refinamento por ciclo pendente.
- A alocação em reservas é manual e respeita disponibilidade, mas não executa um plano completo de divisão percentual. A retirada respeita o percentual e o acumulado já retirado. Alterações de percentual mudam a recomendação futura, não reescrevem movimentos.
- Taxas e tributos da venda são informados como já pagos; não há provisionamento tributário, contas recorrentes ou agenda de parcelas. Compras abertas compõem obrigações, mas despesas futuras só entram como hipótese no simulador.
- Distribuição posterior dos materiais exige custo unitário inteiro em centavos. Reajuste detalhado com subcentavos/rateio histórico está pendente.
- Campos descritivos são opcionais; upload não remove metadados EXIF. As fotos são originais e devem ser revisadas pelo proprietário antes de compartilhá-las. Não há interface de remoção/reordenação nem versões otimizadas para publicação.
- Exportação HTML com originais pode ser grande; oito fotos de 4 MB de vários modelos geram arquivos pesados. Não há compressão automática para preservar as imagens solicitadas.
- Dashboard é acumulado, sem todos os filtros/indicadores do projeto. CSV tem filtro por data UTC de criação; tabelas de cadastros não possuem data. Ledger/movimentações na interface e CSV usam os mil registros mais recentes; a exportação JSON/backup é a alternativa integral.
- Não há PDF/Excel nativo, importação JSON ou restaurador gráfico. O catálogo pode ser impresso como PDF pelo navegador.
- Simulador tem limite de 10.000 unidades, frete fixo ou por unidade, embalagem individual; não implementa frete por faixa, meta de lucro, várias remessas, edição/duplicação ou conversão automática em compra.
- Recomendações por demanda, estoque parado, comparação estatística de fornecedor e projeção temporal das metas ainda estão pendentes. O sistema sinaliza a baixa confiança em históricos pequenos.
- Não há módulo completo de produção própria, emissão fiscal ou integração bancária.
- Não há paginação completa do estado; adequado à validação inicial, requer otimização à medida que o volume aumenta.
- A stack não utiliza React/TypeScript/PostgreSQL/RLS. A alternativa está documentada, e uma migração requer trabalho real.

## Manutenção

Execute testes antes de alterações. Faça backup SQLite consistente, preserve uma cópia fora do computador e teste sua leitura. Não edite o banco manualmente para desfazer vendas. Antes de ampliar para rede, planeje a separação de catálogo público/gestão, HTTPS, acesso, backups automáticos, atualização de runtime e monitoramento.

Não há dependências npm de terceiros nesta versão. O Node deve ser atualizado por uma fonte oficial e revalidado com a suíte do projeto. O módulo SQLite do runtime validado emite aviso experimental.
