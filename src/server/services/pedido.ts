import { createClient } from '@/server/supabase/server'
import { ErroAuth } from '@/server/auth'
import {
  atualizarPrecosItemDoModelo,
  excluirItemPedido,
  salvarItemAvulsoPedido,
  salvarItemPecaPedido,
  type SalvarItemAvulsoPedidoInput,
  type SalvarItemPecaPedidoInput,
} from '@/lib/pedidoItem'

export async function listarPedidos(filtros?: { tipo?: string; statusCodigo?: string }) {
  const supabase = await createClient()
  let q = supabase
    .from('PedidoVenda')
    .select(`
      *,
      Cliente (id, nome, email),
      PedidoVendaStatus!inner (codigo, nome, cor)
    `)
    .order('numeroSequencial', { ascending: false })
  if (filtros?.tipo) q = q.eq('tipo', filtros.tipo)
  if (filtros?.statusCodigo) q = q.eq('PedidoVendaStatus.codigo', filtros.statusCodigo)
  const { data, error } = await q
  if (error) throw error
  return data ?? []
}

export async function obterPedido(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('PedidoVenda')
    .select(`
      *,
      Cliente (*),
      PedidoVendaStatus (*),
      PedidoVendaItem (*, PedidoVendaItemComposicao(*)),
      PedidoVendaPagamento (*),
      PedidoVendaStatusHistorico (*, statusNovoId:PedidoVendaStatus!PedidoVendaStatusHistorico_statusNovoId_fkey(codigo, nome))
    `)
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

export async function criarPedidoOrcamento(input: {
  clienteId: string
  observacoes?: string | null
  configuracaoImpressoraId?: string | null
}) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('criarPedidoOrcamento', {
    p_clienteId: input.clienteId,
    p_observacoes: input.observacoes ?? null,
    p_configuracaoImpressoraId: input.configuracaoImpressoraId ?? null,
  })
  if (error) throw new Error(error.message || 'Erro ao criar orçamento')
  return data as string
}

export async function converterPedidoParaVenda(pedidoId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('converterPedidoOrcamentoParaVenda', {
    p_pedidoVendaId: pedidoId,
  })
  if (error) throw new Error(error.message || 'Erro ao converter para venda')
  return data as string
}

export async function consignarPedido(pedidoId: string, consignacaoId?: string | null) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('consignarPedido', {
    p_pedidoVendaId: pedidoId,
    p_consignacaoId: consignacaoId ?? null,
  })
  if (error) throw new Error(error.message || 'Erro ao consignar pedido')
  return data as string
}

export async function salvarItemPecaNoPedido(pedidoId: string, input: SalvarItemPecaPedidoInput) {
  const supabase = await createClient()
  return salvarItemPecaPedido(supabase, pedidoId, input)
}

export async function salvarItemAvulsoNoPedido(pedidoId: string, input: SalvarItemAvulsoPedidoInput) {
  const supabase = await createClient()
  return salvarItemAvulsoPedido(supabase, pedidoId, input)
}

export async function removerItemDoPedido(pedidoId: string, itemId: string) {
  const supabase = await createClient()
  return excluirItemPedido(supabase, pedidoId, itemId)
}

export async function atualizarPrecosDoModeloNoItem(pedidoId: string, itemId: string) {
  const supabase = await createClient()
  return atualizarPrecosItemDoModelo(supabase, pedidoId, itemId)
}

export async function listarTipoStatus() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('PedidoTipoStatus').select('*')
  if (error) throw error
  return data ?? []
}

export async function atualizarStatusPedido(pedidoId: string, statusId: string, observacoes?: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('atualizarStatusPedidoVenda', {
    p_pedidoVendaId: pedidoId,
    p_statusId: statusId,
    p_observacoes: observacoes ?? null,
  })
  if (error) throw error
  return data
}

export async function fecharFinanceiroPedido(params: {
  pedidoId: string
  canal: 'presencial' | 'shopee'
  valorVenda: number
  valorTaxa?: number
  observacoes?: string
}) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('fecharFinanceiroPedido', {
    p_pedidoVendaId: params.pedidoId,
    p_canal: params.canal,
    p_valorVenda: params.valorVenda,
    p_valorTaxa: params.valorTaxa ?? 0,
    p_observacoes: params.observacoes ?? null,
  })
  if (error) throw new Error(error.message || error.details || 'Erro ao registrar pagamento')
  return data
}

export async function atualizarItemPedido(
  pedidoId: string,
  itemId: string,
  input: { descricao: string; quantidade: number; valorTotal: number },
) {
  const supabase = await createClient()
  const descricao = input.descricao.trim()
  const quantidade = Number(input.quantidade)
  const valorTotal = Number(input.valorTotal)
  if (!descricao) throw new ErroAuth('Informe a descrição', 400)
  if (!(quantidade > 0)) throw new ErroAuth('Quantidade deve ser maior que zero', 400)
  if (!(valorTotal >= 0) || Number.isNaN(valorTotal)) throw new ErroAuth('Valor inválido', 400)

  const { data: pedido, error: errPedido } = await supabase
    .from('PedidoVenda')
    .select('id, tipo, valorDesconto, PedidoVendaStatus (codigo), PedidoVendaPagamento (status)')
    .eq('id', pedidoId)
    .single()
  if (errPedido) throw new Error(errPedido.message)
  if (!pedido) throw new ErroAuth('Pedido não encontrado', 404)

  const status = (pedido as { PedidoVendaStatus?: { codigo?: string } }).PedidoVendaStatus?.codigo
  const tipo = (pedido as { tipo?: string }).tipo
  if (tipo !== 'orcamento' && status !== 'aguardando_pagamento') {
    throw new ErroAuth('Pedido já não pode ter itens alterados', 400)
  }
  const pagos = ((pedido as { PedidoVendaPagamento?: { status: string }[] }).PedidoVendaPagamento ?? [])
    .some((p) => p.status === 'confirmado')
  if (pagos) throw new ErroAuth('Pedido já possui pagamento confirmado', 400)

  const precoUnitario = Math.round((valorTotal / quantidade) * 10000) / 10000
  const { error: errItem } = await supabase
    .from('PedidoVendaItem')
    .update({ descricao, quantidade, valorTotal, precoUnitario })
    .eq('id', itemId)
    .eq('pedidoVendaId', pedidoId)
  if (errItem) throw new Error(errItem.message)

  const { data: itens, error: errItens } = await supabase
    .from('PedidoVendaItem')
    .select('tipo, valorTotal')
    .eq('pedidoVendaId', pedidoId)
  if (errItens) throw new Error(errItens.message)

  let valorFrete = 0
  let precoSubtotal = 0
  for (const i of itens ?? []) {
    const v = Number(i.valorTotal) || 0
    if (i.tipo === 'frete') valorFrete += v
    else precoSubtotal += v
  }
  const desconto = Number((pedido as { valorDesconto?: number }).valorDesconto) || 0
  const precoTotal = Math.round((precoSubtotal + valorFrete - desconto) * 100) / 100

  const { error: errUp } = await supabase
    .from('PedidoVenda')
    .update({ valorFrete, precoSubtotal, precoTotal })
    .eq('id', pedidoId)
  if (errUp) throw new Error(errUp.message)
}

export async function listarStatusPedido(tipo?: string) {
  const supabase = await createClient()
  if (tipo) {
    const { data: permitidos, error: errP } = await supabase
      .from('PedidoTipoStatus')
      .select('statusCodigo')
      .eq('tipo', tipo)
      .eq('permitido', true)
    if (errP) throw errP
    const codigos = (permitidos ?? []).map((p) => p.statusCodigo)
    if (codigos.length === 0) return []
    const { data, error } = await supabase
      .from('PedidoVendaStatus')
      .select('*')
      .eq('ativo', true)
      .in('codigo', codigos)
      .order('ordem')
    if (error) throw error
    return data ?? []
  }
  const { data, error } = await supabase
    .from('PedidoVendaStatus')
    .select('*')
    .eq('ativo', true)
    .order('ordem')
  if (error) throw error
  return data ?? []
}
