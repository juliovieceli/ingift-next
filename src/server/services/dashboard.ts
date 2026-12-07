import { createClient } from '@/server/supabase/server'

export async function obterStatsDashboard() {
  const supabase = await createClient()
  const [c, o, m] = await Promise.all([
    supabase.from('Cliente').select('id', { count: 'exact', head: true }),
    supabase.from('PedidoVenda').select('id', { count: 'exact', head: true }).eq('tipo', 'orcamento'),
    supabase.from('Material').select('*').eq('ativo', true),
  ])
  const materiais = (m.data ?? []) as {
    estoqueAtual: number
    estoqueReservado: number
    estoqueMinimo: number
  }[]
  const estoqueBaixo = materiais.filter(
    (x) => x.estoqueAtual - x.estoqueReservado <= x.estoqueMinimo
  ).length
  return { clientes: c.count ?? 0, orcamentos: o.count ?? 0, estoqueBaixo }
}

export async function obterStatsFinanceiro() {
  const supabase = await createClient()
  const [titulos, contas] = await Promise.all([
    supabase.from('FinanceiroTitulo').select('tipo, valor, valorBaixado, status'),
    supabase.from('FinanceiroContaCaixa').select('saldoAtual').eq('ativo', true),
  ])
  const tList = (titulos.data ?? []) as {
    tipo: string
    valor: number
    valorBaixado: number
    status: string
  }[]
  const receitasPendentes = tList
    .filter((t) => t.tipo === 'receita' && t.status !== 'quitado')
    .reduce((s, t) => s + (Number(t.valor) - Number(t.valorBaixado)), 0)
  const despesasPendentes = tList
    .filter((t) => t.tipo === 'despesa' && t.status !== 'quitado')
    .reduce((s, t) => s + (Number(t.valor) - Number(t.valorBaixado)), 0)
  const saldoCaixa = (contas.data ?? []).reduce(
    (s: number, c: { saldoAtual: number }) => s + Number(c.saldoAtual),
    0
  )
  return { receitasPendentes, despesasPendentes, saldoCaixa }
}
