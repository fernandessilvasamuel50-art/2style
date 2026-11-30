# Arquitetura e decisões

## Visão

Gestão para duas pessoas que revendem camisetas e querem formar capital sem confundir faturamento, recebimento e resultado. A primeira entrega deve permitir operação local consistente e um catálogo comercial alimentado pelo mesmo estoque.

## Atualização do escopo pelo proprietário

- Acesso sem login e senha por enquanto.
- Cores da marca: preto e branco.
- Catálogo compartilhável com fotos reais anexadas pelo proprietário.
- Disponibilidade, recebidas e vendidas por tamanho e cor.

Essas decisões substituem a obrigatoriedade de login da primeira entrega. A autenticação anterior está desligada por padrão e não é apresentada no fluxo local.

## ADR 001 — Monólito modular executável sem serviços externos

Node.js HTTP + SQLite + interface JavaScript modular e CSS. Sem dependências de runtime npm ou chamadas a APIs pagas. A stack React/Next/Supabase/Vercel do pedido era uma sugestão; adotou-se uma alternativa para executar e validar o núcleo sem credenciais, contratação ou disponibilização externa. Não se afirma que a migração para PostgreSQL será automática: há SQL e transações a adaptar.

SQLite permite dados relacionais, chaves estrangeiras, transações, backup consistente e concorrência serializada adequada ao estágio local. O módulo `node:sqlite` em Node 22.21.0 emite aviso experimental. Essa limitação deve ser reavaliada antes da implantação permanente. Requer disco local; não compartilhar o arquivo SQLite por pasta de rede.

## ADR 002 — Domínios pragmáticos

- Comercial: vendas, itens, reservas, devolução integral e recebimentos.
- Compras: itens, pagamentos e recebimentos parciais.
- Estoque: lotes PEPS e diário de movimentações.
- Materiais: estoque próprio, receita por pedido/unidade, custo ainda não distribuído.
- Financeiro: caixa classificado, resultado econômico derivado, envelopes e retiradas.
- Estratégia: configurações futuras, metas e cenários sem lançamentos automáticos.
- Catálogo: projeção comercial dos produtos e variantes, imagens originais e exportação independente.

`src/domain.js` concentra invariantes. `src/server.js` trata transporte, limites, acesso, exportação e imagens. `src/money.js` contém cálculo puro. `src/catalog.js` expõe somente a projeção comercial. `src/db.js` abre o banco e fornece transações. A interface não decide se uma operação financeira é válida; o servidor valida novamente.

## ADR 003 — Centavos e custeio

Dinheiro armazenado em INTEGER, quantidades inteiras. Valores de entrada monetários são convertidos por representação decimal, sem multiplicar números binários de ponto flutuante no formulário. Taxas do simulador são pontos-base, com arredondamento para o centavo mais próximo. Rateios usam maiores restos, empate pela ordem dos itens, conservando o total.

Compras distribuem frete/adicionais/desconto proporcionalmente à quantidade. Cada recebimento cria lotes com custos unitários em centavos; quando há resto, unidades de um mesmo recebimento podem formar dois lotes de valores adjacentes. Saída por PEPS, com desempate estável por id. Consumos guardam o lote de origem. Devoluções restauram os mesmos lotes, preservando custo histórico.

Custos desconhecidos são NULL, nunca zero. A compra de materiais pode ter total conhecido sem rateio por item. A distribuição posterior é auditada. Resultado exibido como estimado se algum custo confirmado de venda está estimado; sem distribuição suficiente, A apurar.

## ADR 004 — Atomicidade e repetição

Operações críticas usam `BEGIN IMMEDIATE`. Saldo de estoque é verificado dentro da transação, que inclui venda, consumo, pagamentos e auditoria. Qualquer erro reverte tudo. Uma chave de idempotência, escopada por empresa/usuário, guarda hash da operação e resposta; repetição idêntica retorna a primeira resposta, e reuso com conteúdo diferente é rejeitado.

## ADR 005 — Acesso

Modo local: loopback apenas, host validado, requisições de mutação exigem Origin correspondente e cabeçalho próprio. Um usuário interno de operação é criado sem senha utilizável. A autorização individual está suspensa por pedido do proprietário; a auditoria local identifica a operação, não qual pessoa física usou o computador.

Modo autenticado opcional: scrypt, cookies HttpOnly/SameSite Strict, sessão de 12 horas, convites de uso único e expiração de 48 horas, limitação de tentativas de login, pertencimento à empresa validado no servidor. `ENABLE_AUTH=1` não basta para uma implantação pronta: configurar HTTPS, cookie Secure, contas e recuperação. A conta interna local não tem senha e não deve ser usada como conta remota.

SQLite não possui RLS equivalente a PostgreSQL. O isolamento é aplicado na camada de domínio e testado. O runtime suporta uma empresa por instalação na apresentação pública do catálogo. Não hospedar várias empresas com catálogo público nesta implementação sem acrescentar roteamento e políticas específicas.

## ADR 006 — Catálogo e imagens

Originais armazenados como BLOB no banco; limite de 4 MB por foto, oito por produto. MIME inferido pela assinatura JPG/PNG/WebP; SVG e HTML recusados. Não há processamento visual, filtros nem geração artificial. Backups incluem as fotos. Galeria usa `object-fit: contain` para preservar enquadramento.

`/catalog` é uma representação pública sem dados internos. `/media/:id` serve imagens de catálogo. O download HTML inclui base64 dos originais e abre offline; não deve ser confundido com sincronização em tempo real. Imagens ainda não são comprimidas; catálogos grandes podem produzir arquivos pesados.

## Implantação futura

Para somente catálogo: publicar a exportação estática em hospedagem escolhida; vendas não se sincronizam automaticamente com essa cópia. Para catálogo dinâmico e gestão compartilhada: escolher servidor Node com volume persistente ou adaptar a camada de dados para PostgreSQL/Supabase. O backend atual usa disco local e não é compatível diretamente com um deploy serverless/Worker do Sites. Não enviar banco, fotos ou finanças para serviços externos sem definir destino e acesso com o proprietário.

Não foram criados recursos de nuvem, repositório GitHub remoto, domínio ou assinatura. A publicação externa permanece pendente.
