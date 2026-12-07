import type { MetadataRoute } from 'next'
import { urlSite } from '@/lib/seo'

export default function robots(): MetadataRoute.Robots {
  const base = urlSite()
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin/',
          '/api/',
          '/conta/pedidos',
          '/conta/confirmar',
          '/loja/carrinho',
          '/loja/checkout',
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
