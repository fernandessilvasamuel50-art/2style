# Validação da versão local

Ambiente: Windows, Node.js 22.21.0. Testes criam bancos próprios em memória ou diretório temporário; o teste de navegador usou `work/2style-qa.sqlite`, separado da operação. Trabalho iniciado em 28/11/2026; verificação final em 29/11/2026, fuso America/Manaus.

## Automatizados

`npm test` executa testes unitários, de integração do domínio e HTTP. A execução final aprovou **38 testes, sem falhas ou testes ignorados**. O relatório da execução fica em `TEST-RESULTS.txt` na raiz. `npm run check` também passou. Nenhum teste usa dados do usuário ou serviço externo. A suíte inclui preservação de nome/cor/tamanho/preço históricos após edição e limite acumulado de retirada.

Cobertura: compra 430, materiais 110, aporte, venda individual, dez vendas, materiais restantes, simulação de 14 peças, pacotes mínimos, frete, desconto, duas camisetas/uma caixa, pagamentos parciais, reserva/cancelamento, devolução integral, recuperação explícita de materiais, insuficiência de produtos/materiais, repetição idempotente, recebimento parcial, rateio exato, distribuição de custos, retiradas indevidas, reservas/transferências, mudança de fase, compra não consumida, isolamento de empresas, perda, persistência, acesso não autenticado, convite, duas sessões disputando última peça, origem externa, logout, modo local direto, upload preservando bytes e catálogo sem custo interno.

O teste HTTP de fotos usa um PNG mínimo de teste, nunca apresentado como foto real de camiseta. Os dados operacionais não receberam esse arquivo.

## Interface no navegador

Executada automação de navegador sobre o banco isolado:

1. Cadastro e configuração inicial antes da solicitação de remover login.
2. Após atualização, acesso direto ao dashboard sem formulário de senha.
3. Configuração de compra de teste com 10 peças, 10 caixas, 50 adesivos e 50 papéis; não gerou venda nem caixa.
4. Recebimento de materiais e mercadoria por formulário.
5. Produtos exibiu 10 disponíveis; Registrar venda abriu a variante correta.
6. Venda de uma peça com recebimento de 69,90; disponibilidade passou a 9 e vendidas a 1.
7. Catálogo interno refletiu 9 peças do tamanho M.
8. Navegação de menu e simulador em viewport móvel; DOM mediu largura de conteúdo igual à área disponível, sem transbordamento global na tela verificada.
9. Simulação com caixa hipotético 699 e materiais daquele banco produziu 15 peças / desembolso 683, pois havia nove caixas disponíveis. Esse resultado difere corretamente do exemplo sem caixas em estoque.
10. Console consultado sem mensagens de erro nessa sequência.

As capturas do navegador retornaram escala/recorte limitado pelo painel disponível; não se afirma inspeção visual pixel a pixel de todos os tamanhos. O roteiro automatizado via ferramenta de navegador não é uma suíte Playwright CI instalada no repositório. Há roteiro reproduzível em `tests/UI-ROTEIRO.md`.

## Não validados / não implementados

Troca de tamanho, devolução parcial, publicação remota, celular físico conectado ao servidor, recuperação por e-mail, restauração por interface, fluxo fiscal e produção própria. Não foram declarados aprovados. A lista de cenários do documento original está parcialmente coberta; quantidade de testes não equivale a cobertura de todos os requisitos.
