import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { listarItensLoja } from '@/server/services/landing'
import { listarSkusPublicos } from '@/server/services/produtoSku'
import { listarCores } from '@/server/services/cores'
import { ProdutoLojaClient } from '@/funcionalidades/loja/ProdutoLojaClient'
import { createClient } from '@/server/supabase/server'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  let itens: { slug: string; titulo: string; descricao: string | null }[] = []
  try {
    itens = (await listarItensLoja()) as typeof itens
  } catch {
    itens = []
  }
  const item = itens.find((i) => i.slug === slug)
  if (!item) return { title: 'Produto' }
  const descricao =
    item.descricao?.trim() ||
    `${item.titulo} em impressão 3D na loja InGift. Peças personalizadas e exclusivas.`
  return {
    title: item.titulo,
    description: descricao,
    openGraph: { title: item.titulo, description: descricao },
  }
}

export default async function ProdutoPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const supabase = await createClient()
  const { data: item } = await supabase
    .from('PortfolioItemPublico')
    .select('id, slug, titulo, descricao, preco, urlsImagem, disponivelVenda')
    .eq('slug', slug)
    .maybeSingle()
  if (!item) notFound()

  const [skusRaw, cores] = await Promise.all([
    listarSkusPublicos(item.id as string),
    listarCores(false),
  ])
  const coresMap = new Map(cores.map((c) => [c.id, c]))
  const skus = skusRaw.map((s) => ({
    id: s.id,
    rotulo: s.rotulo,
    precoVenda: s.precoVenda,
    vendavel: s.vendavel,
    exigeTexto: Boolean(s.exigeTexto),
    esgotado: !s.ativo || s.vendavel <= 0 || (s.corId != null && !coresMap.has(s.corId)),
    cor: s.corId ? coresMap.get(s.corId) ?? null : null,
  }))

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: item.titulo,
    description: item.descricao,
    image: item.urlsImagem,
    offers: {
      '@type': 'Offer',
      price: item.preco,
      priceCurrency: 'BRL',
      availability: item.disponivelVenda
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ProdutoLojaClient
        item={{
          id: item.id as string,
          slug: item.slug as string,
          titulo: item.titulo as string,
          descricao: (item.descricao as string | null) ?? null,
          preco: Number(item.preco ?? 0),
          urlsImagem: (item.urlsImagem as string[]) ?? [],
          disponivelVenda: Boolean(item.disponivelVenda),
        }}
        skus={skus}
      />
    </>
  )
}
