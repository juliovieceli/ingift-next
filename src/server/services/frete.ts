import { createClient } from '@/server/supabase/server'
import { obterProvedorFrete } from '@/server/frete/registry'
import type { FreteSelecionado, ItemCarrinhoFrete } from '@/server/frete/types'
import { obterCarrinho } from '@/server/services/loja'

const TOLERANCIA_PRECO_FRETE = 0.05

export async function cotarFreteLoja(cepDestino: string) {
  const supabase = await createClient()
  const carrinho = (await obterCarrinho()) as {
    itens?: { portfolioItemId: string; quantidade: number }[]
  }
  const itensCarrinho = carrinho?.itens ?? []
  if (itensCarrinho.length === 0) throw new Error('Carrinho vazio')

  const ids = itensCarrinho.map((i) => i.portfolioItemId)
  const { data: produtos, error } = await supabase
    .from('PortfolioItem')
    .select('id, titulo, pesoG, disponivelVenda, publicado')
    .in('id', ids)
  if (error) throw error

  const itens: ItemCarrinhoFrete[] = []
  for (const ci of itensCarrinho) {
    const p = produtos?.find((x) => x.id === ci.portfolioItemId)
    if (!p?.disponivelVenda || !p.publicado) {
      throw new Error(`Item indisponível: ${p?.titulo ?? ci.portfolioItemId}`)
    }
    if (!p.pesoG || p.pesoG <= 0) {
      throw new Error(`Produto sem peso cadastrado: ${p.titulo}`)
    }
    itens.push({
      portfolioItemId: ci.portfolioItemId,
      quantidade: ci.quantidade,
      pesoG: Number(p.pesoG),
    })
  }

  const { data: cfg } = await supabase
    .from('SistemaConfiguracao')
    .select(
      'cepOrigem, pacotePadraoComprimentoCm, pacotePadraoLarguraCm, pacotePadraoAlturaCm, pacotePadraoPesoMinimoG'
    )
    .eq('id', 1)
    .single()

  const cepOrigem = cfg?.cepOrigem?.replace(/\D/g, '')
  if (!cepOrigem) throw new Error('CEP de origem não configurado no sistema')

  const provedor = obterProvedorFrete()
  const resultado = await provedor.cotar({
    cepOrigem,
    cepDestino,
    itens,
    pacote: {
      comprimentoCm: Number(cfg?.pacotePadraoComprimentoCm ?? 25),
      larguraCm: Number(cfg?.pacotePadraoLarguraCm ?? 19),
      alturaCm: Number(cfg?.pacotePadraoAlturaCm ?? 5),
      pesoMinimoG: Number(cfg?.pacotePadraoPesoMinimoG ?? 300),
    },
  })

  return {
    cepOrigem,
    pacote: resultado.pacote,
    opcoes: resultado.opcoes.map(
      (o): FreteSelecionado => ({
        id: o.id,
        company: o.company,
        name: o.name,
        price: o.price,
        delivery_time: o.deliveryTime,
      })
    ),
  }
}

/** Reconsulta SuperFrete e devolve a opção com preço server-side (não confia no client). */
export async function revalidarFreteSelecionado(
  frete: FreteSelecionado,
  cepDestino: string
): Promise<FreteSelecionado> {
  const { opcoes } = await cotarFreteLoja(cepDestino)
  const atual = opcoes.find((o) => String(o.id) === String(frete.id))
  if (!atual) {
    throw new Error(
      'A opção de frete selecionada não está mais disponível. Atualize a cotação e tente de novo.'
    )
  }
  const delta = Math.abs(Number(atual.price) - Number(frete.price))
  if (delta > TOLERANCIA_PRECO_FRETE) {
    throw new Error(
      `O preço do frete mudou (era ${Number(frete.price).toFixed(2)}, agora ${Number(atual.price).toFixed(2)}). Atualize a cotação.`
    )
  }
  return atual
}

export function mapFreteParaRpc(frete: FreteSelecionado) {
  return {
    id: frete.id,
    company: frete.company,
    name: frete.name,
    price: frete.price,
    delivery_time: frete.delivery_time,
  }
}
