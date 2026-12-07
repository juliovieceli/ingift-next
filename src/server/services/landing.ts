import { createClient, supabaseConfigurado } from '@/server/supabase/server'
import { dadosFallbackLanding } from '@/lib/dadosFallback'

export interface ItemDestaqueLoja {
  id: string
  titulo: string
  descricao: string | null
  urlsImagem: string[]
  slug: string | null
  preco: number
  estoqueDisponivel: number | null
  disponivelVenda: boolean
  destaque: boolean
  ordem: number
}

export interface DadosLanding {
  secoes: { slug: string; titulo: string; conteudo: unknown; ordem: number }[]
  destaques: ItemDestaqueLoja[]
}

const MAX_DESTAQUES = 4

function temEstoquePositivo(item: ItemDestaqueLoja) {
  return item.estoqueDisponivel == null || item.estoqueDisponivel > 0
}

export function selecionarDestaquesLoja(itens: ItemDestaqueLoja[]): ItemDestaqueLoja[] {
  const ordenados = [...itens].sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo))
  const comFlag = ordenados.filter((i) => i.destaque)
  if (comFlag.length > 0) return comFlag.slice(0, MAX_DESTAQUES)
  return ordenados
    .filter((i) => i.disponivelVenda && temEstoquePositivo(i))
    .slice(0, MAX_DESTAQUES)
}

export async function buscarDadosLanding(): Promise<DadosLanding> {
  if (!supabaseConfigurado()) {
    return dadosFallbackLanding()
  }

  const supabase = await createClient()
  const secoesRes = await supabase
    .from('SecaoLandingPublica')
    .select('slug, titulo, conteudo, ordem')
    .order('ordem')

  let destaques: ItemDestaqueLoja[] = []
  try {
    const itens = (await listarItensLoja()) as ItemDestaqueLoja[]
    destaques = selecionarDestaquesLoja(itens)
  } catch (err) {
    console.error('[landing] falha ao listar destaques da loja', err)
  }

  if (secoesRes.error || !secoesRes.data?.length) {
    const fallback = dadosFallbackLanding()
    return { ...fallback, destaques: destaques.length ? destaques : fallback.destaques }
  }

  return {
    secoes: secoesRes.data,
    destaques,
  }
}

export async function listarItensLoja() {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('listarItensLojaPublicos')
  if (error) throw error
  return (data ?? []).map((row: Record<string, unknown>) => ({
    ...row,
    disponivelVenda: Boolean(row.disponivelVenda ?? true),
    destaque: Boolean(row.destaque ?? false),
    preco: Number(row.preco ?? 0),
  }))
}
