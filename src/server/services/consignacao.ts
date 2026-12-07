import { createClient } from '@/server/supabase/server'
import {
  atualizarItemConsignacao,
  buscarConsignacao,
  buscarConsignacoes,
  buscarItensConsignacao,
  buscarRecebimentosConsignacao,
  encerrarConsignacao,
  faturarConsignacao,
  marcarItemVendido,
  reverterConsignacaoPedido,
} from '@/lib/consignacao'

export async function listarConsignacoes() {
  const supabase = await createClient()
  return buscarConsignacoes(supabase)
}

export async function obterConsignacao(id: string) {
  const supabase = await createClient()
  return buscarConsignacao(supabase, id)
}

export async function listarItensConsignacao(consignacaoId: string) {
  const supabase = await createClient()
  return buscarItensConsignacao(supabase, consignacaoId)
}

export async function listarRecebimentosConsignacao(consignacaoId: string) {
  const supabase = await createClient()
  return buscarRecebimentosConsignacao(supabase, consignacaoId)
}

export async function marcarVendido(itemId: string, vendido: boolean) {
  const supabase = await createClient()
  await marcarItemVendido(supabase, itemId, vendido)
}

export async function atualizarItem(params: {
  itemId: string
  precoUnitario: number
  quantidade?: number
  descricao?: string
}) {
  const supabase = await createClient()
  await atualizarItemConsignacao(supabase, params)
}

export async function encerrar(id: string) {
  const supabase = await createClient()
  await encerrarConsignacao(supabase, id)
}

export async function reverterPedido(pedidoVendaId: string) {
  const supabase = await createClient()
  await reverterConsignacaoPedido(supabase, pedidoVendaId)
}

export async function faturar(params: {
  consignacaoId: string
  planoContaId: string
  contaCaixaId: string
  dataRecebimento: string
  valor?: number | null
  descricao?: string
}) {
  const supabase = await createClient()
  return faturarConsignacao(supabase, params)
}
