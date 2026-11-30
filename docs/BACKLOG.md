# Product Backlog e rastreabilidade

## Priorização e ciclos

Must: operação local persistente, catálogo/fotos, controle por variante, compras/recebimentos, vendas/materiais/caixa atômicos, valores exatos e exportação. Should: devoluções parciais, troca por tamanho, cancelamento/correção de compras, métricas por lote/período, distribuição completa de lucro e publicação. Could: projeções estatísticas, fornecedores com pontuação, precificação detalhada, Excel/PDF nativos. Won't nesta versão: emissão fiscal e produção industrial completa.

| Ciclo | Entrega | Situação |
|---|---|---|
| Fundação | Modelagem, servidor, banco, interface e acesso | Implementado local; login opcional desativado por solicitação |
| Operação | Produto, variante, compra, recebimento, venda, estoque e embalagem | Implementado; faltam reversões parciais e retificação de compras |
| Financeiro | Caixa, resultado, custos desconhecidos, reservas e aporte | Implementado com proteção de reposição conservadora; há limitações listadas |
| Inteligência | Simulador, pacotes, metas e configuração de fase | Implementado parcialmente; regras multivariadas pendentes |
| Comercial | Fotos, catálogo e disponibilidade por tamanho | Implementado local e exportável; publicação pública pendente |
| Qualidade | Testes unitários/HTTP, validação de interface, documentação | Executado no alcance de VALIDACAO.md; não equivale a auditoria externa |

## Histórias e critérios de aceitação

| História | Critério verificável | Estado |
|---|---|---|
| HU01 Registrar compra | 10 × 35 + 80 = 430; não contabilizar compra como CMV | Implementado/testado |
| HU02 Receber | Entrada só da quantidade conferida; saldo não recebido permanece em trânsito | Implementado/testado |
| HU03 Vender | Venda baixa a variante escolhida e registra recebimento uma vez; falha reverte tudo | Implementado/testado |
| HU04 Embalar | Duas peças podem consumir uma caixa e dois papéis; impedir falta de materiais | Implementado/testado |
| HU05 Resultado | Separar caixa, faturamento, CMV e custo desconhecido; não chamar 159 de lucro | Implementado/testado |
| HU06 Simular | Cenário não altera os lançamentos; conservar 655,20 / 43,80 / 978,60 no exemplo simplificado | Implementado/testado |
| HU07 Crescer | Capacidade usa caixa, obrigações, reserva, frete e pacotes; cenários 50/75/100 | Implementado parcialmente; sem projeção por vários ciclos |
| HU08 Formar estoque | Meta por unidades e acompanhamento de capacidade; mudança de fase explícita | Implementado parcialmente; sem regras de saída combinadas |
| HU09 Guardar | Envelopes não duplicam caixa; transferência não gera lucro | Implementado/testado |
| HU10 Comparar fornecedores | Considerar qualidade, custo entregue e prazo, com comparação calculada | Cadastro disponível; comparação calculada pendente |
| HU11 Mais vendidos | Ranking por tamanho/modelo/período e recomendação por demanda | Contagem por variante disponível; análise avançada pendente |
| HU12 Compartilhar ambiente | Duas sessões usam a mesma empresa e não vendem a última peça simultaneamente | Backend testado; uso remoto adiado com login desligado |
| HU13 Descontos | Total da venda considera desconto, preservando CMV e materiais | Implementado/testado; calculadora específica de promoções pendente |
| HU14 Produção própria | Meta de reserva financeira com progresso real | Meta implementada; fabricação fora do MVP |
| HU15 Cliente opcional | Pedido pode ser confirmado sem cadastro pessoal | Implementado/testado |
| HU16 Fotos reais | Upload preserva bytes, rejeita SVG, vincula fotos ao produto | Implementado/testado |
| HU17 Catálogo | Exibir apenas nome, descrição, fotos, preço e disponibilidade; não divulgar custos | Implementado/testado; link externo pendente |
| HU18 Estoque por tamanho | Vender última G não baixa M; G esgota no catálogo | Implementado/testado |
| HU19 Acesso direto e marca | Abrir sem formulário de login e usar preto/branco | Implementado e validado no navegador |

## Regras RN01–RN32

| Regras | Aplicação / limite |
|---|---|
| RN01,02,03,04,05 | Caixa, receita, estoque e consumo separados; pagamento pendente não é caixa |
| RN06,20,21,27 | Simulações isoladas; valores desconhecidos NULL; estados vazios e estimativas explícitas |
| RN07,08,25 | Movimentos com origem/motivo e auditoria; modo local não distingue pessoas físicas |
| RN09,10,32 | Disponibilidade desconta reservas/obrigações/segurança; proteção de reposição excessivamente conservadora |
| RN11,12,30 | Percentuais somam 100%; fase/configuração explícita, sem reescrever lançamentos; múltiplos critérios pendentes |
| RN13,14,15 | Materiais existentes, pacotes e frete fixo/por unidade; frete por faixas pendente |
| RN16 | Contadores independentes de pedidos, unidades e compras de mercadorias |
| RN17 | Cancelamento de reservas e devolução integral; parcial e troca pendentes |
| RN18,19,26 | Aportes/transferências não são receita; compras não são CMV antes do consumo |
| RN22 | Interface alerta sobre insuficiência de histórico; recomendação estatística por baixa saída pendente |
| RN23 | Campo de qualidade no fornecedor; comparação quantitativa pendente |
| RN24 | Cliente opcional e sem CPF obrigatório |
| RN28,29 | Idempotência e disponibilidade líquida de reservas transacionais |
| RN31 | Simulação/metas não disparam movimentações reais |

## Próximo incremento prioritário

1. Devolução parcial e troca atômica por tamanho, com rateio de desconto e recuperação seletiva de embalagem.
2. Correções auditadas de compra, preço confirmado e devolução ao fornecedor.
3. Refinar capital de reposição por ciclo para não manter proteção acumulada após recompras.
4. Publicar o catálogo em destino acordado, com estratégia clara de atualização; manter gestão sem exposição pública.
5. Editar/reordenar/remover fotos com histórico; eventual foto específica por cor.
6. Filtros de período, lote e fuso coerentes em dashboard, relatórios e indicadores.
7. Comparação de fornecedores, precificação/promoções, edição/duplicação/conversão de simulações.
8. Restaurador assistido de backup, paginação e observabilidade operacional.
