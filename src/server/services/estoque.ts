import { createClient } from '@/server/supabase/server'
import { excluirMovimentacaoEstoque } from '@/lib/estoque'
import { criarDespesaCompra } from '@/lib/financeiro'
import type { Material } from '@/tipos/database'

export async function listarMateriais(apenasAtivos = true) {
  const supabase = await createClient()
  let q = supabase.from('Material').select('*').order('nome')
  if (apenasAtivos) q = q.eq('ativo', true)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as Material[]
}

export async function criarMaterial(payload: Partial<Material>) {
  const supabase = await createClient()
  const { error } = await supabase.from('Material').insert(payload)
  if (error) throw error
}

export async function atualizarMaterial(id: string, payload: Partial<Material>) {
  const supabase = await createClient()
  const { error } = await supabase.from('Material').update(payload).eq('id', id)
  if (error) throw error
}

export async function listarTiposMovimentacao() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('EstoqueTipoMovimentacao').select('*')
  if (error) throw error
  return data ?? []
}

export async function listarMovimentacoes(limite = 100) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('EstoqueMovimentacao')
    .select('*, Material(nome, unidadeMedida), EstoqueTipoMovimentacao(nome, codigo)')
    .order('criadoEm', { ascending: false })
    .limit(limite)
  if (error) throw error
  return data ?? []
}

export async function obterMovimentacao(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('EstoqueMovimentacao')
    .select('*, Material(nome, unidadeMedida), EstoqueTipoMovimentacao(nome, codigo)')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function listarMovimentacoesMaterial(materialId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('EstoqueMovimentacao')
    .select('*, EstoqueTipoMovimentacao(nome, codigo)')
    .eq('materialId', materialId)
    .order('criadoEm', { ascending: false })
    .limit(50)
  if (error) throw error
  return data ?? []
}

export async function criarMovimentacao(params: {
  materialId: string
  tipoMovimentacaoId: string
  quantidade: number
  valorTotal?: number | null
  fornecedor?: string | null
  dataMovimentacao: string
  observacoes?: string | null
  gerarDespesa?: boolean
  planoContaId?: string
  vencimento?: string
}) {
  const supabase = await createClient()
  const { data: movData, error } = await supabase
    .from('EstoqueMovimentacao')
    .insert({
      materialId: params.materialId,
      tipoMovimentacaoId: params.tipoMovimentacaoId,
      quantidade: params.quantidade,
      quantidadeG: params.quantidade,
      valorTotal: params.valorTotal ?? null,
      fornecedor: params.fornecedor ?? null,
      dataMovimentacao: params.dataMovimentacao,
      observacoes: params.observacoes ?? null,
    })
    .select('id')
    .single()
  if (error) throw error

  if (params.gerarDespesa && movData?.id && params.planoContaId && params.vencimento && params.valorTotal) {
    await criarDespesaCompra(supabase, {
      movimentacaoId: movData.id,
      planoContaId: params.planoContaId,
      vencimento: params.vencimento,
    })
  }
  return movData
}

export async function excluirMovimentacao(id: string, motivo?: string) {
  const supabase = await createClient()
  await excluirMovimentacaoEstoque(supabase, id, motivo)
}
