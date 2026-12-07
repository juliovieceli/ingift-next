import { createClient } from '@/server/supabase/server'

export async function listarPrePedidos() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('PrePedido')
    .select(
      '*, PrePedidoItem (*), PrePedidoEnvio (*), PrePedidoPagamento (*), Cliente(nome, email, telefone, documento)'
    )
    .order('criadoEm', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function aceitarPrePedido(prePedidoId: string, clienteId?: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('aceitarPrePedidoMarketplace', {
    p_prePedidoId: prePedidoId,
    p_clienteId: clienteId ?? null,
  })
  if (error) throw error
  return data as string
}

export async function converterPrePedido(prePedidoId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('converterPrePedidoEmPedido', {
    p_prePedidoId: prePedidoId,
  })
  if (error) {
    throw new Error(error.message || 'Erro ao converter pré-pedido em pedido')
  }
  return data as string
}

export async function recusarPrePedido(prePedidoId: string, motivo?: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('recusarPrePedidoMarketplace', {
    p_prePedidoId: prePedidoId,
    p_motivo: motivo ?? null,
  })
  if (error) throw error
  return data
}

export async function contarPrePedidosTriagem() {
  const supabase = await createClient()
  const { count, error } = await supabase
    .from('PrePedido')
    .select('id', { count: 'exact', head: true })
    .eq('origem', 'loja')
    .eq('status', 'pedido_pago')
  if (error) throw error
  return count ?? 0
}
