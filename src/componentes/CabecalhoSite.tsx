'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense, useEffect, type ReactNode } from 'react'
import { TemaToggle } from '@/componentes/TemaToggle'
import { MenuMinhaConta } from '@/componentes/MenuMinhaConta'
import { LinkSecao } from '@/funcionalidades/landing/LinkSecao'
import { scrollParaSecao } from '@/funcionalidades/landing/scrollSecao'
import type { ConteudoMarca } from '@/funcionalidades/landing/conteudoMarca'

type Variante = 'landing' | 'loja'

export function CabecalhoSite({
  marca,
  variante = 'landing',
  extraNav,
}: {
  marca: ConteudoMarca
  variante?: Variante
  extraNav?: ReactNode
}) {
  const pathname = usePathname()

  useEffect(() => {
    if (pathname !== '/') return
    const id = window.location.hash.replace(/^#/, '')
    if (!id) return
    const timer = window.setTimeout(() => scrollParaSecao(id), 80)
    return () => window.clearTimeout(timer)
  }, [pathname])

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--borda)] bg-[var(--superficie)]/95 backdrop-blur">
      <div className="mx-auto flex min-h-12 max-w-6xl items-center justify-between px-4 py-1.5">
        <Link href="/" className="flex h-[calc(3rem-0.75rem)] items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={marca.urlLogo}
            alt={marca.nomeMarca || 'InGift'}
            fetchPriority="high"
            decoding="async"
            className="block h-full max-h-full w-auto max-w-[min(100%,14rem)] object-contain object-left"
          />
          {marca.nomeMarca ? (
            <span className="hidden font-bold text-[var(--texto)] sm:inline">{marca.nomeMarca}</span>
          ) : null}
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          {variante === 'landing' ? (
            <>
              <Link href="/loja" className="text-[var(--texto-secundario)] hover:text-secondary-500">
                Loja
              </Link>
              <LinkSecao id="servicos" className="text-[var(--texto-secundario)] hover:text-secondary-500">
                Serviços
              </LinkSecao>
              <LinkSecao id="destaques" className="text-[var(--texto-secundario)] hover:text-secondary-500">
                Destaques
              </LinkSecao>
              <LinkSecao id="contato" className="text-[var(--texto-secundario)] hover:text-secondary-500">
                Contato
              </LinkSecao>
            </>
          ) : (
            <>
              <Link href="/loja" className="text-[var(--texto-secundario)] hover:text-secondary-500">
                Loja
              </Link>
              <Link href="/loja/carrinho" className="text-[var(--texto-secundario)] hover:text-secondary-500">
                Carrinho
              </Link>
              {extraNav}
            </>
          )}
          <Suspense
            fallback={
              <span className="text-sm text-[var(--texto-secundario)] opacity-60" aria-hidden>
                Conta
              </span>
            }
          >
            <MenuMinhaConta />
          </Suspense>
          <TemaToggle />
        </nav>
      </div>
    </header>
  )
}
