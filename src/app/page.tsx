import type { Metadata } from 'next'
import Link from 'next/link'
import { buscarDadosLanding } from '@/server/services/landing'
import { LayoutLanding } from '@/funcionalidades/landing/LayoutLanding'
import { PaginaInicialClient } from '@/funcionalidades/landing/PaginaInicialClient'
import { parseConteudoMarca } from '@/funcionalidades/landing/conteudoMarca'
import { parseConteudoHero } from '@/funcionalidades/landing/conteudoHero'
import { SITE_DESCRICAO, SITE_NOME, urlSite } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  const dados = await buscarDadosLanding()
  const hero = parseConteudoHero(dados.secoes.find((s) => s.slug === 'hero')?.conteudo)
  const titulo = hero.titulo?.trim() || `${SITE_NOME} — Impressão 3D personalizada`
  const descricao = hero.subtitulo?.trim() || SITE_DESCRICAO
  return {
    title: { absolute: titulo.includes(SITE_NOME) ? titulo : `${titulo} | ${SITE_NOME}` },
    description: descricao,
    alternates: { canonical: urlSite() },
    openGraph: { title: titulo, description: descricao, url: urlSite(), locale: 'pt_BR', type: 'website' },
  }
}

export default async function HomePage() {
  const dados = await buscarDadosLanding()
  const marca = parseConteudoMarca(dados.secoes.find((s) => s.slug === 'marca')?.conteudo)

  return (
    <LayoutLanding marca={marca}>
      <PaginaInicialClient dados={dados} />
      <div className="fixed bottom-4 right-4 z-50 flex gap-2">
        <Link
          href="/loja"
          className="rounded-full bg-[var(--primaria)] px-4 py-2 text-sm font-medium text-[var(--primaria-fg)] shadow-lg"
        >
          Loja
        </Link>
      </div>
    </LayoutLanding>
  )
}
