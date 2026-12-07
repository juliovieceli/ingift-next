import { apiFetch } from './client'

export const pedidosApi = {
  listar: (filtros?: { tipo?: string; status?: string }) => {
    const sp = new URLSearchParams()
    if (filtros?.tipo) sp.set('tipo', filtros.tipo)
    if (filtros?.status) sp.set('status', filtros.status)
    const qs = sp.toString()
    return apiFetch<unknown[]>(`/api/admin/pedidos${qs ? `?${qs}` : ''}`)
  },
  obter: (id: string) => apiFetch<unknown>(`/api/admin/pedidos/${id}`),
  criarOrcamento: (clienteId: string, extras?: { observacoes?: string; configuracaoImpressoraId?: string }) =>
    apiFetch<string>('/api/admin/pedidos', {
      method: 'POST',
      body: JSON.stringify({ clienteId, ...extras }),
    }),
  listarStatus: (tipo?: string) =>
    apiFetch<unknown[]>(`/api/admin/pedidos/status${tipo ? `?tipo=${encodeURIComponent(tipo)}` : ''}`),
  atualizarStatus: (id: string, statusId: string, observacoes?: string) =>
    apiFetch(`/api/admin/pedidos/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ statusId, observacoes }),
    }),
  emitirEtiqueta: (
    id: string,
    payload?: { invoiceKey?: string; invoiceNumber?: string; nonCommercial?: boolean }
  ) =>
    apiFetch<{ providerEnvioId: string; codigoRastreio?: string; urlEtiqueta?: string }>(
      `/api/admin/pedidos/${id}/etiqueta`,
      { method: 'POST', body: JSON.stringify(payload ?? {}) }
    ),
  converterParaVenda: (id: string) =>
    apiFetch<string>(`/api/admin/pedidos/${id}/converter`, { method: 'POST' }),
  consignar: (id: string, consignacaoId?: string | null) =>
    apiFetch<string>(`/api/admin/pedidos/${id}/consignar`, {
      method: 'POST',
      body: JSON.stringify({ consignacaoId }),
    }),
  salvarItem: (id: string, payload: Record<string, unknown>) =>
    apiFetch(`/api/admin/pedidos/${id}/itens`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  excluirItem: (id: string, itemId: string) =>
    apiFetch(`/api/admin/pedidos/${id}/itens?itemId=${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    }),
  atualizarPrecosModelo: (id: string, itemId: string) =>
    apiFetch(`/api/admin/pedidos/${id}/itens/${itemId}/atualizar-modelo`, { method: 'POST' }),
  registrarPagamento: (
    id: string,
    payload: {
      canal: 'presencial' | 'shopee'
      valorVenda: number
      valorTaxa?: number
      observacoes?: string
    }
  ) =>
    apiFetch(`/api/admin/pedidos/${id}/pagamento`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  atualizarItem: (
    pedidoId: string,
    itemId: string,
    payload: { descricao: string; quantidade: number; valorTotal: number }
  ) =>
    apiFetch(`/api/admin/pedidos/${pedidoId}/itens/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
}

export const modelosApi = {
  listar: () => apiFetch<unknown[]>('/api/admin/modelos'),
  salvar: (payload: Record<string, unknown>) =>
    apiFetch('/api/admin/modelos', { method: 'POST', body: JSON.stringify(payload) }),
  renomear: (id: string, nome: string) =>
    apiFetch(`/api/admin/modelos/${id}`, { method: 'PATCH', body: JSON.stringify({ nome }) }),
  atualizar: (
    id: string,
    payload: {
      nome?: string
      observacoes?: string | null
      urlModelo?: string | null
      urlsImagem?: string[]
      peca?: unknown
      config?: unknown
      params?: unknown
      configuracaoImpressoraId?: string | null
    },
  ) => apiFetch(`/api/admin/modelos/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  favoritar: (id: string, favorito: boolean) =>
    apiFetch(`/api/admin/modelos/${id}`, { method: 'PATCH', body: JSON.stringify({ favorito }) }),
  excluir: (id: string) => apiFetch(`/api/admin/modelos/${id}`, { method: 'DELETE' }),
}

export const prePedidosApi = {
  listar: () => apiFetch<unknown[]>('/api/admin/pre-pedidos'),
  aceitar: (id: string, clienteId?: string) =>
    apiFetch<string>(`/api/admin/pre-pedidos/${id}/aceitar`, {
      method: 'POST',
      body: JSON.stringify({ clienteId }),
    }),
  converter: (id: string) =>
    apiFetch<string>(`/api/admin/pre-pedidos/${id}/converter`, { method: 'POST' }),
  recusar: (id: string, motivo?: string) =>
    apiFetch(`/api/admin/pre-pedidos/${id}/recusar`, {
      method: 'POST',
      body: JSON.stringify({ motivo }),
    }),
}

export const clientesApi = {
  listar: () => apiFetch<unknown[]>('/api/admin/clientes'),
  listarAtivos: () => apiFetch<{ id: string; nome: string }[]>('/api/admin/clientes/ativos'),
  criar: (payload: Record<string, unknown>) =>
    apiFetch('/api/admin/clientes', { method: 'POST', body: JSON.stringify(payload) }),
  atualizar: (id: string, payload: Record<string, unknown>) =>
    apiFetch(`/api/admin/clientes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  excluir: (id: string) => apiFetch(`/api/admin/clientes/${id}`, { method: 'DELETE' }),
}

export const impressorasApi = {
  listar: () => apiFetch<unknown[]>('/api/admin/impressoras'),
  listarAtivas: () => apiFetch<unknown[]>('/api/admin/impressoras/ativas'),
  criar: (payload: Record<string, unknown>) =>
    apiFetch('/api/admin/impressoras', { method: 'POST', body: JSON.stringify(payload) }),
  atualizar: (id: string, payload: Record<string, unknown>) =>
    apiFetch(`/api/admin/impressoras/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  excluir: (id: string) => apiFetch(`/api/admin/impressoras/${id}`, { method: 'DELETE' }),
}

export const estoqueApi = {
  listarMateriais: () => apiFetch<unknown[]>('/api/admin/estoque/materiais'),
  criarMaterial: (payload: Record<string, unknown>) =>
    apiFetch('/api/admin/estoque/materiais', { method: 'POST', body: JSON.stringify(payload) }),
  atualizarMaterial: (id: string, payload: Record<string, unknown>) =>
    apiFetch(`/api/admin/estoque/materiais/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  listarTiposMovimentacao: () => apiFetch<unknown[]>('/api/admin/estoque/tipos-movimentacao'),
  listarMovimentacoes: (limite?: number) =>
    apiFetch<unknown[]>(`/api/admin/estoque/movimentacoes${limite ? `?limite=${limite}` : ''}`),
  obterMovimentacao: (id: string) => apiFetch<unknown>(`/api/admin/estoque/movimentacoes/${id}`),
  listarMovimentacoesMaterial: (materialId: string) =>
    apiFetch<unknown[]>(`/api/admin/estoque/materiais/${materialId}/movimentacoes`),
  criarMovimentacao: (payload: Record<string, unknown>) =>
    apiFetch('/api/admin/estoque/movimentacoes', { method: 'POST', body: JSON.stringify(payload) }),
  excluirMovimentacao: (id: string, motivo?: string) =>
    apiFetch(`/api/admin/estoque/movimentacoes/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ motivo }),
    }),
}

export const financeiroApi = {
  listarTitulos: (filtros?: { tipo?: string; status?: string }) => {
    const params = new URLSearchParams()
    if (filtros?.tipo) params.set('tipo', filtros.tipo)
    if (filtros?.status) params.set('status', filtros.status)
    const qs = params.toString()
    return apiFetch<unknown[]>(`/api/admin/financeiro/titulos${qs ? `?${qs}` : ''}`)
  },
  criarTitulo: (payload: Record<string, unknown>) =>
    apiFetch('/api/admin/financeiro/titulos', { method: 'POST', body: JSON.stringify(payload) }),
  atualizarTitulo: (id: string, payload: Record<string, unknown>) =>
    apiFetch(`/api/admin/financeiro/titulos/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  excluirTitulo: (id: string, motivo?: string) =>
    apiFetch(`/api/admin/financeiro/titulos/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ motivo }),
    }),
  listarBaixas: (tituloId: string) =>
    apiFetch<unknown[]>(`/api/admin/financeiro/titulos/${tituloId}/baixas`),
  registrarBaixa: (payload: Record<string, unknown>) =>
    apiFetch('/api/admin/financeiro/baixas', { method: 'POST', body: JSON.stringify(payload) }),
  estornarBaixa: (baixaId: string, motivo?: string) =>
    apiFetch(`/api/admin/financeiro/baixas/${baixaId}/estornar`, {
      method: 'POST',
      body: JSON.stringify({ motivo }),
    }),
  listarContasCaixa: () => apiFetch<unknown[]>('/api/admin/financeiro/contas-caixa'),
  salvarContaCaixa: (id: string | null, payload: Record<string, unknown>) =>
    id
      ? apiFetch(`/api/admin/financeiro/contas-caixa/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      : apiFetch('/api/admin/financeiro/contas-caixa', { method: 'POST', body: JSON.stringify(payload) }),
  excluirContaCaixa: (id: string) =>
    apiFetch(`/api/admin/financeiro/contas-caixa/${id}`, { method: 'DELETE' }),
  listarPlanoContas: () => apiFetch<unknown[]>('/api/admin/financeiro/plano-contas'),
  listarPlanoContasDespesas: () => apiFetch<unknown[]>('/api/admin/financeiro/plano-contas/despesas'),
  salvarPlanoConta: (id: string | null, payload: Record<string, unknown>) =>
    id
      ? apiFetch(`/api/admin/financeiro/plano-contas/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      : apiFetch('/api/admin/financeiro/plano-contas', { method: 'POST', body: JSON.stringify(payload) }),
  excluirPlanoConta: (id: string) =>
    apiFetch(`/api/admin/financeiro/plano-contas/${id}`, { method: 'DELETE' }),
  obterFluxo: () => apiFetch<unknown[]>('/api/admin/financeiro/fluxo'),
}

export const consignacoesApi = {
  listar: () => apiFetch<unknown[]>('/api/admin/consignacoes'),
  obter: (id: string) => apiFetch<unknown>(`/api/admin/consignacoes/${id}`),
  listarItens: (id: string) => apiFetch<unknown[]>(`/api/admin/consignacoes/${id}/itens`),
  listarRecebimentos: (id: string) => apiFetch<unknown[]>(`/api/admin/consignacoes/${id}/recebimentos`),
  marcarVendido: (itemId: string, vendido: boolean) =>
    apiFetch(`/api/admin/consignacoes/itens/${itemId}/vendido`, {
      method: 'POST',
      body: JSON.stringify({ vendido }),
    }),
  atualizarItem: (itemId: string, payload: Record<string, unknown>) =>
    apiFetch(`/api/admin/consignacoes/itens/${itemId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  encerrar: (id: string) =>
    apiFetch(`/api/admin/consignacoes/${id}/encerrar`, { method: 'POST' }),
  reverterPedido: (pedidoVendaId: string) =>
    apiFetch('/api/admin/consignacoes/reverter-pedido', {
      method: 'POST',
      body: JSON.stringify({ pedidoVendaId }),
    }),
  faturar: (payload: Record<string, unknown>) =>
    apiFetch('/api/admin/consignacoes/faturar', { method: 'POST', body: JSON.stringify(payload) }),
}

export const cmsApi = {
  listarSecoes: () => apiFetch<unknown[]>('/api/admin/cms/secoes'),
  salvarSecao: (id: string, payload: Record<string, unknown>) =>
    apiFetch(`/api/admin/cms/secoes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  excluirSecao: (id: string) => apiFetch(`/api/admin/cms/secoes/${id}`, { method: 'DELETE' }),
  listarGrupos: () => apiFetch<unknown[]>('/api/admin/cms/grupos'),
  salvarGrupo: (id: string | null, payload: Record<string, unknown>) =>
    id
      ? apiFetch(`/api/admin/cms/grupos/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      : apiFetch('/api/admin/cms/grupos', { method: 'POST', body: JSON.stringify(payload) }),
  excluirGrupo: (id: string) => apiFetch(`/api/admin/cms/grupos/${id}`, { method: 'DELETE' }),
  listarPortfolio: () => apiFetch<unknown[]>('/api/admin/cms/portfolio'),
  salvarPortfolio: (id: string | null, payload: Record<string, unknown>) =>
    id
      ? apiFetch(`/api/admin/cms/portfolio/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      : apiFetch('/api/admin/cms/portfolio', { method: 'POST', body: JSON.stringify(payload) }),
  excluirPortfolio: (id: string) => apiFetch(`/api/admin/cms/portfolio/${id}`, { method: 'DELETE' }),
  listarItemGrupos: () => apiFetch<{ itemId: string; grupoId: string }[]>('/api/admin/cms/portfolio-item-grupos'),
  sincronizarGruposItem: (itemId: string, grupoIds: string[]) =>
    apiFetch(`/api/admin/cms/portfolio/${itemId}/grupos`, {
      method: 'PUT',
      body: JSON.stringify({ grupoIds }),
    }),
  obterSkusProduto: (itemId: string) =>
    apiFetch<{ skus: unknown[]; modelos: unknown[] }>(`/api/admin/cms/portfolio/${itemId}/skus`),
  salvarSkusProduto: (itemId: string, payload: { modelos?: unknown[]; skus?: unknown[] }) =>
    apiFetch(`/api/admin/cms/portfolio/${itemId}/skus`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  excluirSku: (skuId: string) => apiFetch(`/api/admin/cms/skus/${skuId}`, { method: 'DELETE' }),
}

export const coresApi = {
  listar: () => apiFetch<unknown[]>('/api/admin/cores'),
  salvar: (id: string | null, payload: Record<string, unknown>) =>
    id
      ? apiFetch(`/api/admin/cores/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      : apiFetch('/api/admin/cores', { method: 'POST', body: JSON.stringify(payload) }),
  excluir: (id: string) => apiFetch(`/api/admin/cores/${id}`, { method: 'DELETE' }),
}

export const configuracoesApi = {
  obterSistema: () => apiFetch<unknown>('/api/admin/configuracoes/sistema'),
  atualizarSistema: (payload: Record<string, unknown>) =>
    apiFetch('/api/admin/configuracoes/sistema', { method: 'PATCH', body: JSON.stringify(payload) }),
  listarStatus: () => apiFetch<unknown[]>('/api/admin/configuracoes/status-pedido'),
  salvarStatus: (id: string | null, payload: Record<string, unknown>) =>
    id
      ? apiFetch(`/api/admin/configuracoes/status-pedido/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      : apiFetch('/api/admin/configuracoes/status-pedido', { method: 'POST', body: JSON.stringify(payload) }),
  listarTaxasGateway: () => apiFetch<unknown[]>('/api/admin/configuracoes/taxas-gateway'),
  atualizarTaxaGateway: (id: string, payload: Record<string, unknown>) =>
    apiFetch(`/api/admin/configuracoes/taxas-gateway/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
}

export type UsuarioAdminResumo = {
  id: string
  nomeCompleto: string
  email: string | null
  papel: string
  ativo: boolean
}

export const usuariosAdminApi = {
  listar: () => apiFetch<UsuarioAdminResumo[]>('/api/admin/usuarios'),
  promover: (email: string) =>
    apiFetch<{ id: string; jaEraAdmin: boolean }>('/api/admin/usuarios/promover', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
}

export const dashboardApi = {
  obter: () => apiFetch<{
    clientes: number
    orcamentos: number
    estoqueBaixo: number
    receitasPendentes: number
    despesasPendentes: number
    saldoCaixa: number
  }>('/api/admin/dashboard'),
}

export const lojaApi = {
  carrinho: (detalhado = false) =>
    apiFetch<unknown>(`/api/loja/carrinho${detalhado ? '?detalhado=1' : ''}`),
  atualizarCarrinho: (payload: {
    portfolioItemId: string
    quantidade: number
    skuId?: string | null
    textoPersonalizado?: string | null
  }) =>
    apiFetch('/api/loja/carrinho', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  produto: (slug: string) => apiFetch<unknown>(`/api/loja/produtos/${slug}`),
  cotarFrete: (cepDestino: string) =>
    apiFetch<{ opcoes: FreteOpcao[]; pacote: unknown }>('/api/loja/frete/cotacao', {
      method: 'POST',
      body: JSON.stringify({ cepDestino }),
    }),
  checkout: (payload: CheckoutPayload) =>
    apiFetch<{ url: string; prePedidoId: string }>('/api/loja/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
}

export type FreteOpcao = {
  id: string
  company: string
  name: string
  price: number
  delivery_time: number
}

export type CheckoutPayload = {
  enderecoEntrega: Record<string, string>
  salvarEndereco: boolean
  documento: string
  telefone: string
  freteSelecionado: FreteOpcao
  metodoPagamento?: string
}

export const contaApi = {
  compras: () => apiFetch<{ prePedidos: unknown[]; pedidos: unknown[] }>('/api/conta/compras'),
  atualizarPerfil: (dados: Record<string, unknown>) =>
    apiFetch('/api/conta/compras', { method: 'PATCH', body: JSON.stringify(dados) }),
}

export type SessaoPublica =
  | { logado: false }
  | { logado: true; nome: string; papel: string }

export const authApi = {
  loginAdmin: (email: string, senha: string) =>
    apiFetch('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha }),
    }),
  loginCliente: (email: string, senha: string) =>
    apiFetch('/api/auth/conta/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha }),
    }),
  cadastro: (dados: Record<string, unknown>) =>
    apiFetch<{ ok: boolean; precisaConfirmarEmail?: boolean }>('/api/auth/conta/cadastro', {
      method: 'POST',
      body: JSON.stringify(dados),
    }),
  confirmarEmail: (token: string) =>
    apiFetch<{ ok: boolean; email: string }>('/api/auth/conta/confirmar', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  reenviarConfirmacao: (email: string) =>
    apiFetch('/api/auth/conta/reenviar-confirmacao', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  sessao: () => apiFetch<SessaoPublica>('/api/auth/sessao'),
  logout: () => apiFetch('/api/auth/logout', { method: 'POST' }),
}
