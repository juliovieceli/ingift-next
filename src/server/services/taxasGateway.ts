import { createClient } from '@/server/supabase/server'
import type { Database } from '@/tipos/database'

export type TaxaGatewayPagamento = Database['public']['Tables']['TaxaGatewayPagamento']['Row']

export async function listarTaxasGateway(incluirInativas = true) {
  const supabase = await createClient()
  let q = supabase
    .from('TaxaGatewayPagamento')
    .select('*')
    .order('provedor')
    .order('metodo')
  if (!incluirInativas) q = q.eq('ativo', true)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as TaxaGatewayPagamento[]
}

export async function obterTaxaGatewayPadraoPresencial() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('TaxaGatewayPagamento')
    .select('*')
    .eq('ativo', true)
    .eq('padraoPresencial', true)
    .maybeSingle()
  if (error) throw error
  return (data as TaxaGatewayPagamento | null) ?? null
}

type PayloadTaxa = Partial<{
  nome: string
  provedor: TaxaGatewayPagamento['provedor']
  metodo: TaxaGatewayPagamento['metodo']
  percentual: number
  taxaFixa: number
  padraoPresencial: boolean
  ativo: boolean
}>

export async function atualizarTaxaGateway(id: string, payload: PayloadTaxa) {
  const supabase = await createClient()

  if (payload.padraoPresencial === true) {
    const { error: limpar } = await supabase
      .from('TaxaGatewayPagamento')
      .update({ padraoPresencial: false })
      .neq('id', id)
    if (limpar) throw limpar
  }

  const { error } = await supabase.from('TaxaGatewayPagamento').update(payload).eq('id', id)
  if (error) throw error
  return id
}
