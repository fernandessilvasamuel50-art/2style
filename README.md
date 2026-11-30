# 2STYLE Manager — versão local 0.1

Sistema web executável para operação comercial, estoque por tamanho e cor, embalagens, financeiro e catálogo. Acesso local direto, sem login, conforme a atualização do pedido. Identidade visual preta e branca. Dados persistem em SQLite no servidor, não no navegador.

## Abrir

1. Tenha Node.js 22.13 ou superior instalado. A versão validada foi 22.21.0.
2. Abra `Iniciar-2STYLE.cmd` no Windows, ou execute `npm start` nesta pasta.
3. Acesse **http://127.0.0.1:4181**.
4. Mantenha o servidor aberto durante o uso. Para encerrá-lo, pressione Ctrl+C no terminal.

Não é necessário instalar pacotes npm. O aviso experimental do módulo SQLite no Node 22 é esperado nessa versão.

O banco operacional começa vazio, sem vendas, pagamentos, clientes ou produtos fictícios. Os dados de testes ficam separados. O assistente de configuração cria somente cadastros e compras estimadas, após confirmação; estoque e caixa continuam inalterados até os recebimentos, aportes e pagamentos correspondentes.

## Primeiro uso

- Em **Produtos e estoque**, cadastre o modelo e um tamanho/cor por variante. SKU precisa ser único.
- Em **Catálogo e fotos**, anexe as fotografias reais. JPG, PNG ou WebP, até 4 MB por foto e oito fotos por produto.
- Em **Compras**, registre itens e custos, depois confirme o que recebeu. Somente o recebido entra no estoque disponível.
- Cadastre materiais e suas receitas. Uma caixa e um adesivo por pedido; uma folha de papel por camiseta é a sugestão inicial.
- Em **Financeiro**, registre o aporte realmente realizado e os pagamentos efetivos.
- Use **Registrar venda** na variante correta. Informe quantidade, desconto, recebimento e embalagem. A baixa e o lançamento financeiro são atômicos.
- Consulte recebidas, disponíveis, vendidas e reservadas por tamanho. O catálogo reflete a disponibilidade registrada.

O manual detalhado está em [docs/MANUAL.md](docs/MANUAL.md).

## Catálogo para clientes

**Catálogo e fotos → Visualizar catálogo** abre a apresentação sem dados financeiros internos. **Baixar catálogo compartilhável** gera um HTML independente, com as imagens incluídas. Pode ser enviado como arquivo; o cliente deve baixá-lo e abri-lo no navegador. Alguns mensageiros não exibem HTML diretamente. Também é possível abrir o catálogo no navegador e usar Imprimir → Salvar como PDF.

O arquivo exportado representa o estoque no momento da exportação. Exporte novamente após alterações. O endereço localhost só funciona no computador do servidor; **não é um link público para clientes**. Publicar um catálogo online com atualizações exige uma etapa adicional de hospedagem. Não foi contratada hospedagem nem criado um endereço fictício.

O WhatsApp é configurável. O botão apenas abre uma consulta preparada para o cliente; não envia mensagens automaticamente.

## Verificação

```sh
npm run check
npm test
npm run backup
```

Os testes de negócio e HTTP incluem custos exatos, estoque, embalagens, recebimentos, idempotência, concorrência entre duas sessões, isolamento empresarial, persistência, modo sem login e fotos/catálogo. Consulte [docs/VALIDACAO.md](docs/VALIDACAO.md) para o alcance e as limitações.

## Dados e backup

- `data/2style.sqlite`: banco operacional, incluindo fotos originais.
- `backups/`: cópias consistentes criadas por `npm run backup`.
- `DB_PATH`: permite escolher outro banco; use um arquivo separado para demonstração e testes.
- Relatórios exportam CSV e JSON. O backup SQLite é a cópia integral para restauração.

Copie backups para outro dispositivo periodicamente. Para restaurar: pare o servidor, preserve a pasta `data` atual como cópia de segurança, crie uma nova pasta `data` e coloque nela o backup com o nome `2style.sqlite`. Não misture arquivos WAL de outra execução. Reabra e confira os totais antes de retomar operações. Uma restauração substitui o estado por aquele do backup; exportações JSON não possuem importador nesta versão.

## Estado da entrega

Esta é uma **primeira versão operacional local**, não a conclusão de todos os 36 capítulos do projeto original. O núcleo comercial, catálogo, fotos e cálculos foram implementados. Persistem pendências relevantes: devolução parcial, troca direta de tamanho, indicadores avançados, regras de fases por múltiplos critérios, cancelamento/retificação de compras, edição de cenários, produção própria e implantação online.

O acesso sem senha é restrito a loopback. Não exponha esse modo na internet. A implementação anterior de autenticação ficou disponível para evolução, mas não aparece no fluxo local solicitado. Antes de ativá-la para rede, será necessário preparar as contas, HTTPS, recuperação de acesso e revisão da implantação.

Leia [arquitetura](docs/ARQUITETURA.md), [backlog e critérios de aceitação](docs/BACKLOG.md), [modelo de dados](docs/DADOS.md) e [limitações](docs/LIMITACOES.md).
