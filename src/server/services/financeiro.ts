import { createClient } from '@/server/supabase/server'
import {
  buscarBaixasDeTitulo,
  buscarFluxoCaixaMensal,
  estornarBaixaTitulo,
  excluirTituloFinanceiro,
  registrarBaixaTitulo,
  type LinhaFluxo,
} from '@/lib/financeiro'
import type {
  FinanceiroContaCaixa,
  FinanceiroPlanoConta,
  FinanceiroTitulo,
} from '@/tipos/database'

export async function listarTitulos(filtros?: {
  tipo?: 'receita' | 'despesa'
  status?: FinanceiroTitulo['status']
}) {
  const supabase = await createClient()
  let q = supabase
    .from('FinanceiroTitulo')
    .select(
      '*, FinanceiroPlanoConta(nome), Cliente(nome), PedidoVenda(numeroSequencial), EstoqueMovimentacao(numeroSequencial)'
    )
    .order('dataVencimento', { ascending: true })
  if (filtros?.tipo) q = q.eq('tipo', filtros.tipo)
  if (filtros?.status) q = q.eq('status', filtros.status)
  const { data, error } = await q
  if (error) throw error
  return data ?? []
}

export async function criarTitulo(payload: Partial<FinanceiroTitulo>) {
  const supabase = await createClient()
  const { error } = await supabase.from('FinanceiroTitulo').insert(payload)
  if (error) throw error
}

export async function atualizarTitulo(id: string, payload: Partial<FinanceiroTitulo>) {
  const supabase = await createClient()
  const { error } = await supabase.from('FinanceiroTitulo').update(payload).eq('id', id)
  if (error) throw error
}

export async function excluirTitulo(id: string, motivo?: string) {
  const supabase = await createClient()
  await excluirTituloFinanceiro(supabase, id, motivo)
}

export async function listarBaixasTitulo(tituloId: string) {
  const supabase = await createClient()
  return buscarBaixasDeTitulo(supabase, tituloId)
}

export async function registrarBaixa(params: {
  tituloId: string
  contaId: string
  valor: number
  dataBaixa: string
  obs?: string
}) {
  const supabase = await createClient()
  return registrarBaixaTitulo(supabase, params)
}

export async function estornarBaixa(baixaId: string, motivo?: string) {
  const supabase = await createClient()
  await estornarBaixaTitulo(supabase, baixaId, motivo)
}

export async function listarContasCaixa() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('FinanceiroContaCaixa').select('*').order('nome')
  if (error) throw error
  return (data ?? []) as FinanceiroContaCaixa[]
}

export async function salvarContaCaixa(id: string | null, payload: Partial<FinanceiroContaCaixa>) {
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('FinanceiroContaCaixa').update(payload).eq('id', id)
    if (error) throw error
  } else {
    const { error } = await supabase.from('FinanceiroContaCaixa').insert(payload)
    if (error) throw error
  }
}

export async function excluirContaCaixa(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('FinanceiroContaCaixa').delete().eq('id', id)
  if (error) throw error
}

export async function listarPlanoContas() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('FinanceiroPlanoConta')
    .select('*')
    .order('tipo')
    .order('ordem')
  if (error) throw error
  return (data ?? []) as FinanceiroPlanoConta[]
}

export async function listarPlanoContasDespesas() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('FinanceiroPlanoConta')
    .select('*')
    .eq('tipo', 'despesa')
    .eq('ativo', true)
    .order('nome')
  if (error) throw error
  return data ?? []
}

export async function salvarPlanoConta(
  id: string | null,
  payload: Partial<FinanceiroPlanoConta> & { codigo?: string }
) {
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('FinanceiroPlanoConta').update(payload).eq('id', id)
    if (error) throw error
  } else {
    const { error } = await supabase.from('FinanceiroPlanoConta').insert(payload)
    if (error) throw error
  }
}

export async function excluirPlanoConta(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('FinanceiroPlanoConta').delete().eq('id', id)
  if (error) throw error
}

export async function obterFluxoCaixa(): Promise<LinhaFluxo[]> {
  const supabase = await createClient()
  return buscarFluxoCaixaMensal(supabase)
}
