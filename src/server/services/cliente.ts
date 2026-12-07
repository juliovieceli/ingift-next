import { createClient } from '@/server/supabase/server'
import type { Cliente } from '@/tipos/database'

export async function listarClientesAtivos() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('Cliente')
    .select('id, nome')
    .eq('ativo', true)
    .order('nome')
  if (error) throw error
  return data ?? []
}

export async function listarClientes() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('Cliente').select('*').order('nome')
  if (error) throw error
  return (data ?? []) as Cliente[]
}

export async function criarCliente(payload: Partial<Cliente>) {
  const supabase = await createClient()
  const { data, error } = await supabase.from('Cliente').insert(payload).select('id').single()
  if (error) throw error
  return data
}

export async function atualizarCliente(id: string, payload: Partial<Cliente>) {
  const supabase = await createClient()
  const { error } = await supabase.from('Cliente').update(payload).eq('id', id)
  if (error) throw error
}

export async function excluirCliente(id: string) {
  const supabase = await createClient()
  const { data: pedidos, error: errBusca } = await supabase
    .from('PedidoVenda')
    .select('numeroSequencial')
    .eq('clienteId', id)
  if (errBusca) throw errBusca
  if (pedidos && pedidos.length > 0) {
    const nums = pedidos.map((o) => `#${o.numeroSequencial}`).join(', ')
    throw new Error(
      `Não é possível excluir: cliente possui ${pedidos.length} pedido(s) vinculado(s) (${nums}).`
    )
  }
  const { error } = await supabase.from('Cliente').delete().eq('id', id)
  if (error) throw error
}
