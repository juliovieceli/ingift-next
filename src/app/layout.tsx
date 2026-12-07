import type { Metadata } from 'next'
import './globals.css'
import { ProvedorQuery } from '@/providers/ProvedorQuery'
import Script from 'next/script'
import { SITE_DESCRICAO, SITE_NOME, urlSite } from '@/lib/seo'

const gscVerification = process.env.NEXT_PUBLIC_GSC_VERIFICATION

export const metadata: Metadata = {
  title: {
    default: `${SITE_NOME} — Impressão 3D personalizada`,
    template: `%s | ${SITE_NOME}`,
  },
  description: SITE_DESCRICAO,
  metadataBase: new URL(urlSite()),
  keywords: [
    'impressão 3D',
    'impressão 3D personalizada',
    'prototipagem 3D',
    'brindes corporativos',
    'peças 3D',
    'InGift',
  ],
  openGraph: {
    title: `${SITE_NOME} — Impressão 3D personalizada`,
    description: SITE_DESCRICAO,
    locale: 'pt_BR',
    type: 'website',
    siteName: SITE_NOME,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NOME} — Impressão 3D personalizada`,
    description: SITE_DESCRICAO,
  },
  verification: gscVerification ? { google: gscVerification } : undefined,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID ?? 'G-XXXXXXXXXX'
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('ingift-tema');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme:dark)').matches))document.documentElement.classList.add('dark')}catch(e){}})()`,
          }}
        />
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
        <Script id="ga4" strategy="afterInteractive">{`
          window.dataLayer=window.dataLayer||[];
          function gtag(){dataLayer.push(arguments);}
          gtag('js',new Date());
          gtag('config','${gaId}');
        `}</Script>
      </head>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <ProvedorQuery>{children}</ProvedorQuery>
      </body>
    </html>
  )
}
