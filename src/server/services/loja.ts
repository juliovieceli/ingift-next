import { cookies } from 'next/headers'
import { createClient } from '@/server/supabase/server'

const CARRINHO_COOKIE = 'ingift_cart_session'

export async function obterSessionCarrinho(): Promise<string> {
  const jar = await cookies()
  let sessionId = jar.get(CARRINHO_COOKIE)?.value
  if (!sessionId) {
    sessionId = crypto.randomUUID()
    jar.set(CARRINHO_COOKIE, sessionId, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
    })
  }
  return sessionId
}

export async function obterCarrinho() {
  const supabase = await createClient()
  const sessionId = await obterSessionCarrinho()
  const { data, error } = await supabase.rpc('obterCarrinho', { p_sessionId: sessionId })
  if (error) throw error
  return data
}

export async function obterCarrinhoDetalhado() {
  const supabase = await createClient()
  const sessionId = await obterSessionCarrinho()
  const carrinho = (await obterCarrinho()) as {
    itens?: {
      portfolioItemId: string
      quantidade: number
      skuId?: string
      textoPersonalizado?: string
    }[]
  }
  const itens = carrinho?.itens ?? []
  if (itens.length === 0) return { itens: [], subtotal: 0 }

  const ids = [...new Set(itens.map((i) => i.portfolioItemId))]
  const skuIds = [...new Set(itens.map((i) => i.skuId).filter(Boolean))] as string[]
  const { data: produtos, error } = await supabase
    .from('PortfolioItemPublico')
    .select('id, titulo, slug, preco, urlsImagem, estoqueDisponivel, disponivelVenda')
    .in('id', ids)
  if (error) throw error

  let skus: { id: string; rotulo: string; precoVenda: number | null }[] = []
  if (skuIds.length > 0) {
    const { data: skuData, error: skuErr } = await supabase
      .from('ProdutoSku')
      .select('id, rotulo, precoVenda')
      .in('id', skuIds)
    if (skuErr) throw skuErr
    skus = skuData ?? []
  }

  const detalhados = itens.map((i) => {
    const p = produtos?.find((x) => x.id === i.portfolioItemId)
    const sku = i.skuId ? skus.find((s) => s.id === i.skuId) : undefined
    const preco = Number(sku?.precoVenda ?? p?.preco ?? 0)
    return {
      portfolioItemId: i.portfolioItemId,
      skuId: i.skuId ?? null,
      textoPersonalizado: i.textoPersonalizado ?? null,
      quantidade: i.quantidade,
      titulo: p?.titulo ?? 'Produto',
      rotuloSku: sku?.rotulo ?? null,
      slug: p?.slug,
      precoUnitario: preco,
      valorTotal: preco * i.quantidade,
      urlsImagem: p?.urlsImagem ?? [],
      estoqueDisponivel: p?.estoqueDisponivel,
    }
  })

  const subtotal = detalhados.reduce((acc, i) => acc + i.valorTotal, 0)
  return { itens: detalhados, subtotal }
}

export async function atualizarCarrinho(input: {
  portfolioItemId: string
  quantidade: number
  skuId?: string | null
  textoPersonalizado?: string | null
}) {
  const { portfolioItemId, quantidade, skuId, textoPersonalizado } = input
  const supabase = await createClient()
  if (quantidade > 0) {
    const { data: produto, error: prodErr } = await supabase
      .from('PortfolioItem')
      .select('id, publicado, disponivelVenda, estoqueDisponivel, titulo')
      .eq('id', portfolioItemId)
      .maybeSingle()
    if (prodErr) throw prodErr
    if (!produto?.publicado) {
      throw new Error(`Produto indisponível: ${produto?.titulo ?? portfolioItemId}`)
    }

    let skuQuery = supabase
      .from('ProdutoSku')
      .select('id, estoque, reservado, ativo, corId, precoVenda, exigeTexto, rotulo')
      .eq('portfolioItemId', portfolioItemId)
      .eq('ativo', true)
    if (skuId) skuQuery = skuQuery.eq('id', skuId)
    const { data: skus, error: skuErr } = await skuQuery.order('ordem').limit(1)
    if (skuErr) throw skuErr
    const sku = skus?.[0]
    if (!sku) throw new Error(`SKU indisponível para ${produto.titulo}`)
    if (sku.corId) {
      const { data: cor } = await supabase.from('Cor').select('ativo').eq('id', sku.corId).maybeSingle()
      if (!cor?.ativo) throw new Error(`Cor indisponível para ${produto.titulo}`)
    }
    const vendavel = Math.max(Number(sku.estoque) - Number(sku.reservado), 0)
    if (!produto.disponivelVenda || vendavel < quantidade) {
      throw new Error(`Estoque insuficiente para ${produto.titulo}`)
    }
    if (sku.exigeTexto && !textoPersonalizado?.trim()) {
      throw new Error('Informe o texto personalizado')
    }
  }

  const sessionId = await obterSessionCarrinho()
  const atual = (await obterCarrinho()) as {
    itens?: {
      portfolioItemId: string
      quantidade: number
      skuId?: string
      textoPersonalizado?: string
    }[]
  }
  const itens = [...(atual?.itens ?? [])]
  const chave = (i: { portfolioItemId: string; skuId?: string }) =>
    `${i.portfolioItemId}:${i.skuId ?? ''}`
  const alvo = `${portfolioItemId}:${skuId ?? ''}`
  const idx = itens.findIndex((i) => chave(i) === alvo)
  if (quantidade <= 0) {
    if (idx >= 0) itens.splice(idx, 1)
  } else if (idx >= 0) {
    itens[idx] = {
      portfolioItemId,
      quantidade,
      skuId: skuId ?? itens[idx].skuId,
      textoPersonalizado: textoPersonalizado ?? itens[idx].textoPersonalizado,
    }
  } else {
    itens.push({
      portfolioItemId,
      quantidade,
      skuId: skuId ?? undefined,
      textoPersonalizado: textoPersonalizado ?? undefined,
    })
  }
  const { data, error } = await supabase.rpc('atualizarCarrinho', {
    p_sessionId: sessionId,
    p_itens: itens,
    p_clienteId: null,
  })
  if (error) throw error
  return data
}

export async function obterPerfilCliente(userId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('Cliente')
    .select('id, nome, email, telefone, documento, enderecoEntrega')
    .eq('authUserId', userId)
    .single()
  if (error) throw error
  return data
}

export async function atualizarPerfilCliente(_userId: string, dados: Record<string, unknown>) {
  const supabase = await createClient()
  const { error: perfilErr } = await supabase.rpc('atualizarPerfilCliente', {
    p_nome: (dados.nome as string) ?? undefined,
    p_telefone: (dados.telefone as string) ?? undefined,
    p_documento: (dados.documento as string) ?? undefined,
    p_email: (dados.email as string) ?? undefined,
  })
  if (perfilErr) throw perfilErr

  if (dados.enderecoEntrega && typeof dados.enderecoEntrega === 'object') {
    const { error: endErr } = await supabase.rpc('salvarEnderecoPadrao', {
      p_endereco: dados.enderecoEntrega,
    })
    if (endErr) throw endErr
  }
}

export async function salvarEnderecoPadrao(_userId: string, endereco: Record<string, string>) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('salvarEnderecoPadrao', {
    p_endereco: endereco,
  })
  if (error) throw error
  return data
}

export async function listarComprasCliente(userId: string) {
  const supabase = await createClient()
  const { data: cliente } = await supabase
    .from('Cliente')
    .select('id')
    .eq('authUserId', userId)
    .single()
  if (!cliente) return { prePedidos: [], pedidos: [] }

  const [{ data: prePedidos }, { data: pedidos }] = await Promise.all([
    supabase
      .from('PrePedido')
      .select(
        'id, numeroSequencial, origem, status, subtotal, valorFrete, valorTotal, criadoEm, pedidoVendaId, PrePedidoItem(id, descricao, quantidade, precoUnitario, valorTotal), PrePedidoEnvio(transportadora, codigoRastreio, status), PrePedidoPagamento(provedor, status, metodoPagamento)'
      )
      .eq('clienteId', cliente.id)
      .eq('origem', 'loja')
      .order('criadoEm', { ascending: false }),
    supabase
      .from('PedidoVenda')
      .select('id, numeroSequencial, precoTotal, criadoEm, PedidoVendaStatus(nome, codigo)')
      .eq('clienteId', cliente.id)
      .order('criadoEm', { ascending: false }),
  ])

  return { prePedidos: prePedidos ?? [], pedidos: pedidos ?? [] }
}
