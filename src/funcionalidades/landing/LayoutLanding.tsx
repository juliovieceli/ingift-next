'use client'

import type { ReactNode } from 'react'
import { CabecalhoSite } from '@/componentes/CabecalhoSite'
import { Rodape } from './Rodape'
import type { ConteudoMarca } from './conteudoMarca'

export function LayoutLanding({
  children,
  marca,
}: {
  children: ReactNode
  marca: ConteudoMarca
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <CabecalhoSite marca={marca} variante="landing" />
      <main className="entrada-hero flex-1">{children}</main>
      <Rodape nomeMarca={marca.nomeMarca} />
    </div>
  )
}
