import { createClient } from '@/server/supabase/server'

export type ProdutoSku = {
  id: string
  portfolioItemId: string
  codigo: string | null
  rotulo: string
  corId: string | null
  opcaoIds: string[]
  precoVenda: number | null
  estoque: number
  reservado: number
  ativo: boolean
  ordem: number
  exigeTexto: boolean
}

export type PortfolioItemModelo = {
  id: string
  portfolioItemId: string
  modeloId: string
  quantidade: number
  ordem: number
}

export async function listarSkusProduto(portfolioItemId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('ProdutoSku')
    .select('*')
    .eq('portfolioItemId', portfolioItemId)
    .order('ordem')
  if (error) throw error
  return (data ?? []) as ProdutoSku[]
}

export async function listarSkusPublicos(portfolioItemId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('ProdutoSku')
    .select('id, portfolioItemId, rotulo, corId, precoVenda, estoque, reservado, ativo, ordem, exigeTexto')
    .eq('portfolioItemId', portfolioItemId)
    .eq('ativo', true)
    .order('ordem')
  if (error) throw error
  return (data ?? []).map((s) => ({
    ...s,
    vendavel: Math.max(Number(s.estoque ?? 0) - Number(s.reservado ?? 0), 0),
  }))
}

export async function salvarSku(id: string | null, payload: Partial<ProdutoSku>) {
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('ProdutoSku').update(payload).eq('id', id)
    if (error) throw error
    return id
  }
  const { data, error } = await supabase.from('ProdutoSku').insert(payload).select('id').single()
  if (error) throw error
  return data.id as string
}

export async function excluirSku(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('ProdutoSku').delete().eq('id', id)
  if (error) throw error
}

export async function sincronizarModelosProduto(
  portfolioItemId: string,
  modelos: { modeloId: string; quantidade: number; ordem?: number }[],
) {
  const supabase = await createClient()
  const { error: delErr } = await supabase
    .from('PortfolioItemModelo')
    .delete()
    .eq('portfolioItemId', portfolioItemId)
  if (delErr) throw delErr
  if (modelos.length === 0) return
  const { error } = await supabase.from('PortfolioItemModelo').insert(
    modelos.map((m, i) => ({
      portfolioItemId,
      modeloId: m.modeloId,
      quantidade: m.quantidade,
      ordem: m.ordem ?? i,
    })),
  )
  if (error) throw error
}

export async function listarModelosProduto(portfolioItemId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('PortfolioItemModelo')
    .select('*')
    .eq('portfolioItemId', portfolioItemId)
    .order('ordem')
  if (error) throw error
  return (data ?? []) as PortfolioItemModelo[]
}

export async function ajustarEstoqueSku(skuId: string, estoque: number, observacao?: string) {
  const supabase = await createClient()
  const { data: sku, error: getErr } = await supabase
    .from('ProdutoSku')
    .select('*')
    .eq('id', skuId)
    .single()
  if (getErr) throw getErr
  const atual = Number(sku.estoque ?? 0)
  const delta = estoque - atual
  const { error } = await supabase
    .from('ProdutoSku')
    .update({ estoque })
    .eq('id', skuId)
  if (error) throw error
  if (delta !== 0) {
    await supabase.from('ProdutoSkuMovimentacao').insert({
      skuId,
      tipo: delta > 0 ? 'reposicao' : 'ajuste',
      quantidade: Math.abs(delta),
      observacao: observacao ?? null,
    })
  }
  await espelharEstoqueItem(sku.portfolioItemId as string)
}

async function espelharEstoqueItem(portfolioItemId: string) {
  const supabase = await createClient()
  const { data: skus } = await supabase
    .from('ProdutoSku')
    .select('estoque, reservado, ativo')
    .eq('portfolioItemId', portfolioItemId)
  const vendavel = (skus ?? [])
    .filter((s) => s.ativo)
    .reduce((acc, s) => acc + Math.max(Number(s.estoque) - Number(s.reservado), 0), 0)
  await supabase
    .from('PortfolioItem')
    .update({ estoqueDisponivel: vendavel })
    .eq('id', portfolioItemId)
}
