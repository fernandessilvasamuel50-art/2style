# Modelo relacional, dicionário e fluxos

## Diagrama

```mermaid
erDiagram
  companies ||--o{ members : possui
  users ||--o{ members : participa
  users ||--o{ sessions : acessa
  companies ||--o{ products : cadastra
  products ||--o{ variants : diferencia
  products ||--o{ images : apresenta
  companies ||--o{ materials : utiliza
  contacts ||--o{ purchases : fornece
  purchases ||--|{ purchase_items : contem
  purchase_items ||--o{ lots : recebe
  contacts ||--o{ sales : compra
  sales ||--|{ sale_items : contem
  variants ||--o{ sale_items : vende
  sales ||--o{ consumptions : consome
  lots ||--o{ consumptions : origina
  companies ||--o{ movements : rastreia
  companies ||--o{ ledger : movimenta
  companies ||--o{ envelopes : aloca
  companies ||--o{ goals : busca
  companies ||--o{ simulations : projeta
  companies ||--o{ audit : audita
  companies ||--o{ requests : deduplica
```

## Dicionário

IDs são UUID textuais. Datas de eventos são ISO 8601 UTC; exibição usa fuso configurado. Dinheiro é centavo inteiro; flags estimadas são 0/1. A definição exata de colunas, constraints e índices está em `migrations/001.sql`.

| Tabela | Papel e campos relevantes |
|---|---|
| companies | Nome e settings JSON: fase, distribuição, segurança, metas, reposição, fuso, WhatsApp |
| users | E-mail, nome e hash de senha; conta interna local com credencial desabilitada |
| members | PK composta empresa/usuário, papel owner/admin |
| sessions | Hash de token, usuário, expiração; sem uso no modo local |
| invites | Hash, empresa, e-mail permitido, expiração e consumo único |
| contacts | Cliente/fornecedor, nome e detalhes opcionais |
| products | Modelo comercial, nome e metadados descritivos |
| variants | Produto, SKU único por empresa, tamanho, cor, preço e mínimo |
| images | Produto, empresa, MIME, BLOB original e data |
| materials | Nome, consumo por pedido/unidade, quantidade, pacote e preço de referência |
| purchases | Compra de goods/materials, total, pago, estimativa, status, fornecedor opcional |
| purchase_items | Item polimórfico, quantidade, recebido, custo total alocado ou NULL |
| lots | Item, tipo, origem da compra, disponível, quantidade original, custo por unidade, estimativa |
| sales | Cliente opcional, estado, bruto, desconto, líquido antes de tributos, taxas, tributos, método |
| sale_items | Variante, quantidade e preço histórico da venda |
| sale_item_snapshots | Nome, SKU, cor e tamanho no momento da venda; preservados após edição do catálogo |
| consumptions | Venda, lote, quantidade consumida e devolvida |
| movements | Tipo/item, delta de quantidade, origem, motivo, responsável e data |
| ledger | Tipo de movimentação, delta monetário, origem, nota, responsável e data |
| envelopes | PK empresa/nome; saldo não negativo; subdivisões virtuais do caixa |
| goals | Nome, indicador, alvo positivo e prazo opcional |
| simulations | Entrada e resultado JSON, nome e data; sem efeitos contábeis |
| audit | Ação, dados da operação, responsável e data; sem exclusão pela aplicação |
| requests | PK empresa/usuário/chave; hash da solicitação e resposta serializada |

As colunas de item/origem polimórficas são validadas na camada de domínio. Não há FK direta dessas colunas para duas tabelas. Relações de produtos, vendas, compras, usuários e consumos possuem FKs. A aplicação não oferece exclusão física de movimentos confirmados. Restrições CHECK evitam quantidades negativas e recebimento/devolução acima do original. Índices cobrem empresa/data, lotes por item e consumos por venda.

## Fluxos

```mermaid
flowchart LR
  Cadastro[Produto e variantes] --> Compra[Compra registrada]
  Compra --> Receber[Conferência parcial ou integral]
  Receber --> Lotes[Lotes disponíveis]
  Aporte[Aporte real] --> Caixa[Caixa]
  Caixa --> Pagamento[Pagamento da compra]
  Lotes --> Venda[Confirmar venda]
  Materiais[Materiais recebidos] --> Venda
  Venda --> Consumo[Consumos e saída de estoque]
  Venda --> Recebimento[Recebimento imediato ou posterior]
  Recebimento --> Caixa
  Consumo --> Resultado[Resultado gerencial]
  Lotes --> Catalogo[Catálogo por tamanho]
  Fotos[Fotos reais] --> Catalogo
  Caixa --> Simulador[Simulação sem lançamentos]
```

Venda reservada consome disponibilidade de mercadoria e cria consumo rastreável, mas não reconhece receita/CMV/embalagem até confirmação. Por isso a avaliação atual de estoque em lotes livres não inclui mercadorias reservadas; é uma limitação da métrica patrimonial apresentada, embora a quantidade reservada apareça separadamente.

Ledger não é um razão contábil de partidas dobradas: é um diário gerencial de caixa. Perdas de inventário geram anotação de valor econômico com delta de caixa zero. O resultado incorpora esse custo sem simular saída de dinheiro.

## Evolução de esquema

As migrações numeradas são executadas em ordem e registradas em `schema_migrations`, cada uma dentro de transação. `001.sql` cria o núcleo e as imagens. `002_sale_item_snapshots.sql` preserva atributos comerciais de vendas; registros anteriores à migração recebem uma cópia dos atributos existentes no momento da migração. Isso não reconstrói alterações históricas desconhecidas. Mudanças futuras exigem novo arquivo numerado; não modificar uma migração já aplicada. Fazer backup antes de evoluir o esquema.
