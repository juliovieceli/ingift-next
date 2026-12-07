import { createClient } from '@/server/supabase/server'
import type { Database, PedidoVendaStatus } from '@/tipos/database'

type ConfigSistema = Database['public']['Tables']['SistemaConfiguracao']['Row']

export async function obterConfigSistema() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('SistemaConfiguracao').select('*').eq('id', 1).single()
  if (error) throw error
  return data as ConfigSistema
}

export async function atualizarConfigSistema(payload: Partial<ConfigSistema>) {
  const supabase = await createClient()
  const { error } = await supabase.from('SistemaConfiguracao').update(payload).eq('id', 1)
  if (error) throw error
}

export async function listarStatusPedidoTodos() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('PedidoVendaStatus').select('*').order('ordem')
  if (error) throw error
  return (data ?? []) as PedidoVendaStatus[]
}

export async function salvarStatusPedido(id: string | null, payload: Partial<PedidoVendaStatus>) {
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('PedidoVendaStatus').update(payload).eq('id', id)
    if (error) throw error
  } else {
    const { error } = await supabase.from('PedidoVendaStatus').insert(payload)
    if (error) throw error
  }
}
