'use client'

import Link from 'next/link'
import { Package } from 'lucide-react'
import { Botao } from '@/componentes/ui/Botao'
import { EstadoVazio } from '@/componentes/ui/EstadoVazio'
import { usePrefersMotion } from '@/hooks/usePrefersMotion'
import { useScrollReveal } from '@/hooks/useScrollReveal'
import type { ItemDestaqueLoja } from '@/server/services/landing'

interface Props {
  titulo: string
  subtitulo?: string
  itens: ItemDestaqueLoja[]
}

function formatarPreco(preco: number) {
  return Number(preco).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function SecaoDestaques({ titulo, subtitulo, itens }: Props) {
  const { ref, className } = useScrollReveal()
  const { hoverCapaz } = usePrefersMotion()

  return (
    <section id="destaques" ref={ref} className={`secao-lazy bg-[var(--superficie)] px-4 py-16 ${className}`}>
      <div className="mx-auto max-w-6xl">
        <h2 className="text-center text-3xl font-bold text-[var(--texto)]">{titulo}</h2>
        {subtitulo ? (
          <p className="mx-auto mt-3 max-w-xl text-center text-[var(--texto-secundario)]">{subtitulo}</p>
        ) : null}

        {itens.length > 0 ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {itens.map((item, idx) => {
              const esgotado = !item.disponivelVenda
              const href = item.slug ? `/loja/${item.slug}` : '/loja'
              return (
                <Link
                  key={item.id}
                  href={href}
                  className={`group flex flex-col overflow-hidden rounded-xl border border-[var(--borda)] bg-[var(--superficie)] transition hover:border-secondary-500/50 ${
                    hoverCapaz ? 'hover:shadow-md' : ''
                  }`}
                  style={{ transitionDelay: `${idx * 60}ms` }}
                >
                  <div className="relative aspect-square overflow-hidden bg-[var(--superficie-elevada)]">
                    {item.urlsImagem?.[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.urlsImagem[0]}
                        alt={item.titulo}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-[var(--texto-muted)]">
                        Sem imagem
                      </div>
                    )}
                    {esgotado ? (
                      <span className="absolute right-2 top-2 rounded-full bg-[var(--superficie)]/90 px-2 py-0.5 text-xs font-medium text-[var(--texto-muted)]">
                        Esgotado
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col p-3">
                    <p className="font-medium text-[var(--texto)]">{item.titulo}</p>
                    <p className="mt-auto pt-2 text-lg font-bold text-[var(--primaria)]">
                      {formatarPreco(item.preco)}
                    </p>
                  </div>
                </Link>
              )
            })}
          </div>
        ) : (
          <div className="mt-10">
            <EstadoVazio
              icone={Package}
              titulo="Nenhum destaque no momento"
              descricao="Em breve novos produtos na loja."
            />
          </div>
        )}

        <div className="mt-8 flex justify-center">
          <Link href="/loja">
            <Botao variante="fantasma">Ver loja</Botao>
          </Link>
        </div>
      </div>
    </section>
  )
}
