import { createClient } from '@/server/supabase/server'
import type { ImpressoraConfiguracao } from '@/tipos/database'

export async function listarImpressoras() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('ImpressoraConfiguracao').select('*').order('nome')
  if (error) throw error
  return (data ?? []) as ImpressoraConfiguracao[]
}

export async function listarImpressorasAtivas() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('ImpressoraConfiguracao')
    .select('*')
    .eq('ativo', true)
    .order('nome')
  if (error) throw error
  return (data ?? []) as ImpressoraConfiguracao[]
}

export async function criarImpressora(payload: Partial<ImpressoraConfiguracao>) {
  const supabase = await createClient()
  const { error } = await supabase.from('ImpressoraConfiguracao').insert(payload)
  if (error) throw error
}

export async function atualizarImpressora(id: string, payload: Partial<ImpressoraConfiguracao>) {
  const supabase = await createClient()
  const { error } = await supabase.from('ImpressoraConfiguracao').update(payload).eq('id', id)
  if (error) throw error
}

export async function excluirImpressora(id: string) {
  const supabase = await createClient()
  const { data: pedidos, error: errPed } = await supabase
    .from('PedidoVenda')
    .select('numeroSequencial')
    .eq('configuracaoImpressoraId', id)
  if (errPed) throw errPed
  if (pedidos && pedidos.length > 0) {
    const nums = pedidos.map((o) => `#${o.numeroSequencial}`).join(', ')
    throw new Error(
      `Não é possível excluir: impressora vinculada a ${pedidos.length} pedido(s) (${nums}).`
    )
  }
  const { error } = await supabase.from('ImpressoraConfiguracao').delete().eq('id', id)
  if (error) throw error
}
