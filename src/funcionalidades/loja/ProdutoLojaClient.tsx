'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BadgeStatus } from '@/componentes/ui/BadgeStatus'
import { Botao } from '@/componentes/ui/Botao'
import { Input } from '@/componentes/ui/Input'
import { lojaApi } from '@/lib/api'

type Sku = {
  id: string
  rotulo: string
  precoVenda: number | null
  vendavel: number
  exigeTexto: boolean
  esgotado: boolean
  cor: { id: string; nome: string; hex: string } | null
}

type Item = {
  id: string
  slug: string
  titulo: string
  descricao: string | null
  preco: number
  urlsImagem: string[]
  disponivelVenda: boolean
}

export function ProdutoLojaClient({
  item,
  skus,
}: {
  item: Item
  skus: Sku[]
}) {
  const router = useRouter()
  const [skuId, setSkuId] = useState(skus.find((s) => !s.esgotado)?.id ?? skus[0]?.id ?? '')
  const [texto, setTexto] = useState('')
  const [imgIdx, setImgIdx] = useState(0)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  const sku = useMemo(() => skus.find((s) => s.id === skuId) ?? skus[0], [skus, skuId])
  const preco = Number(sku?.precoVenda ?? item.preco ?? 0)
  const esgotado =
    !item.disponivelVenda || !sku || sku.esgotado || (sku.vendavel ?? 0) <= 0

  const imagens = item.urlsImagem?.length ? item.urlsImagem : []

  async function adicionar() {
    setErro('')
    if (!sku) return
    if (sku.exigeTexto && !texto.trim()) {
      setErro('Informe o texto personalizado')
      return
    }
    setSalvando(true)
    try {
      await lojaApi.atualizarCarrinho({
        portfolioItemId: item.id,
        quantidade: 1,
        skuId: sku.id,
        textoPersonalizado: texto.trim() || null,
      })
      router.push('/loja/carrinho')
      router.refresh()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível adicionar')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link href="/loja" className="text-sm text-[var(--texto-secundario)] hover:underline">
        ← Voltar à loja
      </Link>
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div>
          {imagens[imgIdx] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imagens[imgIdx]}
              alt={item.titulo}
              className="w-full rounded-xl object-cover"
            />
          ) : (
            <div className="aspect-square rounded-xl bg-[var(--borda)]" />
          )}
          {imagens.length > 1 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {imagens.map((url, i) => (
                <button
                  key={url + i}
                  type="button"
                  onClick={() => setImgIdx(i)}
                  className={`h-16 w-16 overflow-hidden rounded-lg border ${
                    i === imgIdx ? 'border-secondary-500' : 'border-[var(--borda)]'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold">{item.titulo}</h1>
            {esgotado ? <BadgeStatus rotulo="Esgotado" variante="alerta" tamanho="md" /> : null}
          </div>
          <p className="mt-4 text-2xl font-bold text-[var(--primaria)]">
            {preco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
          {item.descricao ? (
            <>
              <h2 className="mt-6 text-lg font-semibold">Detalhes do produto</h2>
              <p className="mt-2 text-[var(--texto-secundario)]">{item.descricao}</p>
            </>
          ) : null}

          {skus.length > 1 ? (
            <div className="mt-6 space-y-2">
              <p className="text-sm font-medium text-[var(--texto)]">Variação</p>
              <div className="flex flex-wrap gap-2">
                {skus.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={s.esgotado}
                    onClick={() => setSkuId(s.id)}
                    className={`rounded-lg border px-3 py-2 text-sm transition ${
                      skuId === s.id
                        ? 'border-secondary-500 bg-secondary-500/15'
                        : 'border-[var(--borda)]'
                    } ${s.esgotado ? 'opacity-40' : ''}`}
                  >
                    {s.cor ? (
                      <span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ backgroundColor: s.cor.hex }} />
                    ) : null}
                    {s.rotulo}
                    {s.esgotado ? ' (esgotado)' : ''}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {sku?.exigeTexto ? (
            <div className="mt-4">
              <Input
                rotulo="Texto personalizado"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Nome, frase, etc."
              />
            </div>
          ) : null}

          {erro ? <p className="mt-3 text-sm text-erro">{erro}</p> : null}

          {esgotado ? (
            <p className="mt-6 text-sm text-[var(--texto-muted)]">
              Esta variação está esgotada e não pode ser adicionada ao carrinho.
            </p>
          ) : (
            <div className="mt-6">
              <Botao onClick={adicionar} disabled={salvando}>
                {salvando ? 'Adicionando...' : 'Adicionar ao carrinho'}
              </Botao>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
