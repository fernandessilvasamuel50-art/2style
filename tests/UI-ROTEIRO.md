# Roteiro de regressão de interface

Execute com DB_PATH apontando para um banco de teste separado. Nunca use a operação real para esses cenários.

- Abrir sem login no modo local; conferir paleta preto/branco e navegação.
- Cadastrar produto, variantes M e G, editar preço futuro sem alterar venda passada.
- Anexar JPG/PNG/WebP real de teste autorizado; conferir preservação e galeria; tentar SVG e arquivo acima de 4 MB.
- Registrar compra com 2 M e 1 G, receber parcialmente e concluir.
- Cadastrar e receber materiais; configurar caixa por pedido e papel por unidade.
- Vender G; verificar G esgotado, M intacto, catálogo atualizado, pagamento e materiais conciliados.
- Reservar M; verificar redução da disponibilidade sem receita/caixa. Cancelar e conferir liberação.
- Vender duas M em uma caixa; conferir baixa de duas peças, uma caixa e dois papéis.
- Receber saldo pendente; tentar valor excedente; conferir mensagem e ausência de duplicidade.
- Devolver pedido integral e verificar produtos, caixa e materiais conforme recuperação explícita.
- Exportar catálogo, desconectar servidor e abrir arquivo: imagens e conteúdo devem continuar legíveis, com aviso de data da cópia.
- Em largura 390 e 1366, verificar menus, formulário de venda, tabelas com rolagem interna e catálogo.
- Navegar por teclado; confirmar foco em diálogo e retorno ao controle anterior.
- Recarregar página e reiniciar servidor; conferir persistência.

Registrar resultados observados em VALIDACAO.md. Não marcar cenários não executados como aprovados.
