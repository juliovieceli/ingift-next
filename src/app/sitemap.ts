import type { MetadataRoute } from 'next'
import { listarItensLoja } from '@/server/services/landing'
import { urlSite } from '@/lib/seo'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = urlSite()
  let itens: { slug: string }[] = []
  try {
    itens = (await listarItensLoja()) as { slug: string }[]
  } catch {
    itens = []
  }

  return [
    { url: base, lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/loja`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/conta/cadastro`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.4 },
    { url: `${base}/conta/login`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.3 },
    ...itens.map((i) => ({
      url: `${base}/loja/${i.slug}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ]
}
