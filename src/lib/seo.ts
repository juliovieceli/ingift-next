import type { Metadata } from 'next'

export const SITE_NOME = 'InGift'
export const SITE_DESCRICAO =
  'Impressão 3D personalizada, prototipagem, brindes corporativos e loja de peças exclusivas da InGift.'

export function urlSite(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
}

export const robotsPrivado: Metadata['robots'] = {
  index: false,
  follow: false,
  googleBot: { index: false, follow: false },
}

export function metadataPagina(opts: {
  titulo: string
  descricao: string
  path?: string
  indexar?: boolean
}): Metadata {
  const canonical = opts.path ? `${urlSite()}${opts.path}` : undefined
  return {
    title: opts.titulo,
    description: opts.descricao,
    alternates: canonical ? { canonical } : undefined,
    robots: opts.indexar === false ? robotsPrivado : undefined,
    openGraph: {
      title: `${opts.titulo} | ${SITE_NOME}`,
      description: opts.descricao,
      url: canonical,
      locale: 'pt_BR',
      siteName: SITE_NOME,
      type: 'website',
    },
  }
}
