import type { Metadata } from 'next'
import Link from 'next/link'
import { Package } from 'lucide-react'
import { BadgeStatus } from '@/componentes/ui/BadgeStatus'
import { EstadoVazio } from '@/componentes/ui/EstadoVazio'
import { listarItensLoja } from '@/server/services/landing'

export const metadata: Metadata = {
  title: 'Loja de impressão 3D',
  description:
    'Compre peças de impressão 3D personalizadas da InGift: produtos exclusivos, prototipagem e itens prontos para entrega.',
  alternates: { canonical: '/loja' },
}

type ItemLoja = {
  id: string
  slug: string
  titulo: string
  preco: number
  urlsImagem: string[]
  disponivelVenda: boolean
  estoqueDisponivel: number | null
}

function estaEsgotado(item: ItemLoja) {
  if (!item.disponivelVenda) return true
  if (item.estoqueDisponivel != null && item.estoqueDisponivel <= 0) return true
  return false
}

export default async function LojaPage() {
  let itens: ItemLoja[] = []
  try {
    itens = (await listarItensLoja()) as ItemLoja[]
  } catch {
    itens = []
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-[var(--texto)]">Loja de impressão 3D</h1>
        <p className="mt-2 text-[var(--texto-secundario)]">
          Peças exclusivas, prototipagem e produtos personalizados da InGift.
        </p>
      </div>
      {itens.length === 0 ? (
        <EstadoVazio
          icone={Package}
          titulo="Nenhum produto disponível"
          descricao="Volte em breve — estamos preparando novidades na loja."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {itens.map((item) => {
            const esgotado = estaEsgotado(item)
            return (
              <Link
                key={item.id}
                href={`/loja/${item.slug}`}
                className="overflow-hidden rounded-xl border border-[var(--borda)] bg-[var(--superficie)] shadow-sm transition hover:shadow-md"
              >
                <div className="relative">
                  {item.urlsImagem?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.urlsImagem[0]}
                      alt={item.titulo}
                      loading="lazy"
                      decoding="async"
                      className="aspect-square w-full object-cover"
                    />
                  ) : (
                    <div className="aspect-square w-full bg-[var(--borda)]" />
                  )}
                  {esgotado ? (
                    <div className="absolute right-2 top-2">
                      <BadgeStatus rotulo="Esgotado" variante="alerta" />
                    </div>
                  ) : null}
                </div>
                <div className="p-4">
                  <h2 className="font-semibold text-[var(--texto)]">{item.titulo}</h2>
                  <p className="mt-1 text-lg font-bold text-[var(--primaria)]">
                    {Number(item.preco).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
