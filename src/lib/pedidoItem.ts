import type { SupabaseClient } from '@supabase/supabase-js'

import {
  calcularItemAvulso,
  calcularItemPeca,
  composicaoParaPeca,
  configSnapshotDeConfig,
  pecaParaComposicao,
  paramsMargemDeConfig,
  type AvulsoCalculo,
  type ComposicaoLinha,
  type ConfigOperacional,
  type ParamsMargemItem,
  type PecaCalculo,
} from '@/lib/calculadora'
import type { PedidoVendaItem, PedidoVendaItemComposicao } from '@/tipos/database'

export type SalvarItemPecaPedidoInput = {
  peca: PecaCalculo
  config: ConfigOperacional
  params?: Partial<ParamsMargemItem>
  modeloId?: string | null
  itemId?: string | null
}

export type SalvarItemAvulsoPedidoInput = {
  avulso: AvulsoCalculo
  config: ConfigOperacional
  params?: Partial<ParamsMargemItem>
  itemId?: string | null
}

export type PedidoItemComComposicao = PedidoVendaItem & {
  PedidoVendaItemComposicao?: PedidoVendaItemComposicao[]
}

type DadosCalculoPedido = Record<string, unknown>

function num(v: unknown, fallback = 0): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback
}

export function configDeItemPedido(item: PedidoItemComComposicao): ConfigOperacional {
  const d = (item.dadosCalculo ?? {}) as DadosCalculoPedido
  return {
    consumoKwh: num(d.consumoKwh),
    precoKwh: num(d.precoKwh),
    valorMaquina: num(d.valorMaquina),
    vidaUtilHoras: num(d.vidaUtilHoras),
    margemMultiplicador: num(d.margemMultiplicador, 1),
    taxaFalha: num(d.taxaFalha),
    taxaMarketplace: num(d.taxaMarketplace),
  }
}

export function itemPedidoParaPeca(item: PedidoItemComComposicao): {
  peca: PecaCalculo
  composicao: ComposicaoLinha[]
  params: ParamsMargemItem
} {
  const d = (item.dadosCalculo ?? {}) as DadosCalculoPedido
  const comp = [...(item.PedidoVendaItemComposicao ?? [])].sort((a, b) => a.ordem - b.ordem)
  const composicao: ComposicaoLinha[] = comp.map((c) => ({
    materialId: c.materialId,
    categoria: c.categoria,
    descricao: c.descricao ?? undefined,
    tipo: c.tipo ?? undefined,
    cor: c.cor ?? undefined,
    quantidade: Number(c.quantidade),
    unidadeMedida: c.unidadeMedida,
    custoUnitario: Number(c.custoUnitario),
    pesoG: c.pesoG != null ? Number(c.pesoG) : undefined,
  }))

  const peca = composicaoParaPeca(
    str(d.nomePeca, item.descricao),
    num(d.tempoHoras),
    num(d.tempoMinutos),
    num(d.quantidade, Number(item.quantidade) || 1),
    str(d.observacoes),
    composicao,
  )

  const params: ParamsMargemItem = {
    taxaFalha: num(d.taxaFalha),
    margemMultiplicador: num(d.margemMultiplicador, 1),
    taxaMarketplace: num(d.taxaMarketplace),
    taxaGatewayPercentual: num(d.taxaGatewayPercentual),
    taxaGatewayFixa: num(d.taxaGatewayFixa),
    adicional: num(d.adicional),
    desconto: num(d.desconto),
  }

  return { peca, composicao, params }
}

export function itemPedidoParaAvulso(item: PedidoItemComComposicao): AvulsoCalculo {
  const d = (item.dadosCalculo ?? {}) as DadosCalculoPedido
  const qtd = num(d.quantidade, Number(item.quantidade) || 1)
  return {
    nome: str(d.nome, item.descricao),
    quantidade: qtd,
    custoUnitario: num(d.custoUnitario, Number(item.custoUnitario) || 0),
    materialId: (typeof d.materialId === 'string' ? d.materialId : item.materialId) ?? undefined,
    aplicarMargem: d.aplicarMargem !== false,
    ehFrete: Boolean(d.ehFrete) || item.tipo === 'frete',
    observacoes: str(d.observacoes),
  }
}

export function paramsDeItemPedido(item: PedidoItemComComposicao): ParamsMargemItem {
  const d = (item.dadosCalculo ?? {}) as DadosCalculoPedido
  return {
    taxaFalha: num(d.taxaFalha),
    margemMultiplicador: num(d.margemMultiplicador, 1),
    taxaMarketplace: num(d.taxaMarketplace),
    taxaGatewayPercentual: num(d.taxaGatewayPercentual),
    taxaGatewayFixa: num(d.taxaGatewayFixa),
    adicional: num(d.adicional),
    desconto: num(d.desconto),
  }
}

function mergeParams(config: ConfigOperacional, extra?: Partial<ParamsMargemItem>): ParamsMargemItem {
  return { ...paramsMargemDeConfig(config), ...extra }
}

async function salvarComposicaoItem(
  supabase: SupabaseClient,
  pedidoVendaItemId: string,
  composicao: ComposicaoLinha[],
) {
  await supabase.from('PedidoVendaItemComposicao').delete().eq('pedidoVendaItemId', pedidoVendaItemId)
  for (const [ordem, linha] of composicao.entries()) {
    const custoTotal = Number(linha.quantidade) * Number(linha.custoUnitario)
    const { error } = await supabase.from('PedidoVendaItemComposicao').insert({
      pedidoVendaItemId,
      materialId: linha.materialId,
      categoria: linha.categoria,
      descricao: linha.descricao ?? linha.tipo ?? null,
      tipo: linha.tipo ?? null,
      cor: linha.cor ?? null,
      quantidade: linha.quantidade,
      unidadeMedida: linha.unidadeMedida,
      custoUnitario: linha.custoUnitario,
      custoTotal,
      pesoG: linha.pesoG ?? null,
      ordem,
    })
    if (error) throw error
  }
}

async function recalcularTotaisPedido(supabase: SupabaseClient, pedidoVendaId: string) {
  const { data: itens, error } = await supabase
    .from('PedidoVendaItem')
    .select('tipo, valorTotal, custoUnitario, quantidade')
    .eq('pedidoVendaId', pedidoVendaId)
  if (error) throw error

  let valorFrete = 0
  let precoSubtotal = 0
  let custoSubtotal = 0
  for (const i of itens ?? []) {
    const vt = Number(i.valorTotal) || 0
    const cu = Number(i.custoUnitario) || 0
    const q = Number(i.quantidade) || 0
    if (i.tipo === 'frete') valorFrete += vt
    else {
      precoSubtotal += vt
      custoSubtotal += cu * q
    }
  }

  const { data: ped } = await supabase
    .from('PedidoVenda')
    .select('valorDesconto')
    .eq('id', pedidoVendaId)
    .single()
  const desconto = Number(ped?.valorDesconto) || 0
  const precoTotal = Math.max(0, precoSubtotal + valorFrete - desconto)

  const { error: errUp } = await supabase
    .from('PedidoVenda')
    .update({ custoSubtotal, precoSubtotal, valorFrete, precoTotal })
    .eq('id', pedidoVendaId)
  if (errUp) throw errUp
}

async function assertPedidoEditavel(supabase: SupabaseClient, pedidoVendaId: string) {
  const { data, error } = await supabase
    .from('PedidoVenda')
    .select('id, tipo, travado, PedidoVendaStatus(codigo)')
    .eq('id', pedidoVendaId)
    .single()
  if (error) throw error
  if (!data) throw new Error('Pedido não encontrado')
  if (data.travado) throw new Error('Pedido travado — não pode editar itens')
  if (data.tipo !== 'orcamento') {
    const codigo = (data as { PedidoVendaStatus?: { codigo?: string } }).PedidoVendaStatus?.codigo
    if (codigo !== 'aguardando_pagamento') {
      throw new Error('Pedido não permite edição de itens neste status')
    }
  }
  return data
}

export async function salvarItemPecaPedido(
  supabase: SupabaseClient,
  pedidoVendaId: string,
  input: SalvarItemPecaPedidoInput,
) {
  await assertPedidoEditavel(supabase, pedidoVendaId)
  const params = mergeParams(input.config, input.params)
  const resultado = calcularItemPeca(configSnapshotDeConfig(input.config), input.peca, params)
  const composicao = pecaParaComposicao(input.peca)
  const qtd = Math.max(1, input.peca.quantidade)
  const valorTotal = resultado.precoFinal
  const custoTotal = resultado.custoProducaoTotal
  const dadosCalculo = {
    nomePeca: input.peca.nomePeca,
    tempoHoras: input.peca.tempoHoras,
    tempoMinutos: input.peca.tempoMinutos,
    quantidade: input.peca.quantidade,
    observacoes: input.peca.observacoes,
    ...params,
    consumoKwh: input.config.consumoKwh,
    precoKwh: input.config.precoKwh,
    valorMaquina: input.config.valorMaquina,
    vidaUtilHoras: input.config.vidaUtilHoras,
  }

  const row = {
    pedidoVendaId,
    tipo: 'peca' as const,
    descricao: input.peca.nomePeca || 'Peça',
    quantidade: qtd,
    custoUnitario: custoTotal / qtd,
    precoUnitario: valorTotal / qtd,
    valorTotal,
    modeloId: input.modeloId ?? null,
    dadosCalculo,
  }

  let itemId = input.itemId ?? null
  if (itemId) {
    const { error } = await supabase
      .from('PedidoVendaItem')
      .update(row)
      .eq('id', itemId)
      .eq('pedidoVendaId', pedidoVendaId)
    if (error) throw error
  } else {
    const { data: ord } = await supabase
      .from('PedidoVendaItem')
      .select('ordem')
      .eq('pedidoVendaId', pedidoVendaId)
      .order('ordem', { ascending: false })
      .limit(1)
    const ordem = (ord?.[0]?.ordem ?? -1) + 1
    const { data, error } = await supabase
      .from('PedidoVendaItem')
      .insert({ ...row, ordem })
      .select('id')
      .single()
    if (error || !data) throw error ?? new Error('Falha ao salvar item')
    itemId = data.id
  }

  await salvarComposicaoItem(supabase, itemId!, composicao)
  await recalcularTotaisPedido(supabase, pedidoVendaId)
  return itemId!
}

export async function salvarItemAvulsoPedido(
  supabase: SupabaseClient,
  pedidoVendaId: string,
  input: SalvarItemAvulsoPedidoInput,
) {
  await assertPedidoEditavel(supabase, pedidoVendaId)
  const params = mergeParams(input.config, input.params)
  const resultado = calcularItemAvulso(input.avulso, params)
  const qtd = Math.max(1, input.avulso.quantidade)
  const valorTotal = resultado.precoFinal
  const row = {
    pedidoVendaId,
    tipo: 'avulso' as const,
    descricao: input.avulso.nome || 'Avulso',
    quantidade: qtd,
    custoUnitario: Number(input.avulso.custoUnitario) || 0,
    precoUnitario: valorTotal / qtd,
    valorTotal,
    materialId: input.avulso.materialId ?? null,
    modeloId: null,
    dadosCalculo: { ...input.avulso, ...params },
  }

  let itemId = input.itemId ?? null
  if (itemId) {
    const { error } = await supabase
      .from('PedidoVendaItem')
      .update(row)
      .eq('id', itemId)
      .eq('pedidoVendaId', pedidoVendaId)
    if (error) throw error
  } else {
    const { data: ord } = await supabase
      .from('PedidoVendaItem')
      .select('ordem')
      .eq('pedidoVendaId', pedidoVendaId)
      .order('ordem', { ascending: false })
      .limit(1)
    const ordem = (ord?.[0]?.ordem ?? -1) + 1
    const { data, error } = await supabase
      .from('PedidoVendaItem')
      .insert({ ...row, ordem })
      .select('id')
      .single()
    if (error || !data) throw error ?? new Error('Falha ao salvar item')
    itemId = data.id
  }

  await recalcularTotaisPedido(supabase, pedidoVendaId)
  return itemId!
}

export async function excluirItemPedido(
  supabase: SupabaseClient,
  pedidoVendaId: string,
  itemId: string,
) {
  await assertPedidoEditavel(supabase, pedidoVendaId)
  const { error } = await supabase
    .from('PedidoVendaItem')
    .delete()
    .eq('id', itemId)
    .eq('pedidoVendaId', pedidoVendaId)
  if (error) throw error
  await recalcularTotaisPedido(supabase, pedidoVendaId)
}

export async function atualizarPrecosItemDoModelo(
  supabase: SupabaseClient,
  pedidoVendaId: string,
  itemId: string,
) {
  await assertPedidoEditavel(supabase, pedidoVendaId)
  const { data: item, error } = await supabase
    .from('PedidoVendaItem')
    .select('id, modeloId')
    .eq('id', itemId)
    .eq('pedidoVendaId', pedidoVendaId)
    .single()
  if (error || !item) throw error ?? new Error('Item não encontrado')
  if (!item.modeloId) throw new Error('Item sem modelo vinculado')

  const { data: modelo, error: errMod } = await supabase
    .from('ModeloPeca')
    .select('*, ModeloPecaComposicao(*)')
    .eq('id', item.modeloId)
    .single()
  if (errMod || !modelo) throw errMod ?? new Error('Modelo não encontrado')

  const { modeloParaPeca } = await import('@/lib/modeloPeca')
  const { peca, config, params } = modeloParaPeca(modelo)
  return salvarItemPecaPedido(supabase, pedidoVendaId, {
    peca,
    config,
    params,
    modeloId: item.modeloId,
    itemId,
  })
}
