'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ShoppingCart } from 'lucide-react'
import { formatarMoeda } from '@/lib/calculadora'
import { authApi, lojaApi, type SessaoPublica } from '@/lib/api'
import { urlLogin } from '@/lib/urlLogin'
import { EstadoVazio } from '@/componentes/ui/EstadoVazio'
import { Botao } from '@/componentes/ui/Botao'

type ItemCarrinho = {
  portfolioItemId: string
  skuId?: string | null
  rotuloSku?: string | null
  textoPersonalizado?: string | null
  quantidade: number
  titulo: string
  precoUnitario: number
  valorTotal: number
}

export default function CarrinhoPage() {
  const router = useRouter()
  const [itens, setItens] = useState<ItemCarrinho[]>([])
  const [subtotal, setSubtotal] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [sessao, setSessao] = useState<SessaoPublica | null>(null)

  async function carregar() {
    setCarregando(true)
    try {
      const data = (await lojaApi.carrinho(true)) as {
        itens?: ItemCarrinho[]
        subtotal?: number
      }
      setItens(data.itens ?? [])
      setSubtotal(Number(data.subtotal ?? 0))
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    let cancelado = false
    lojaApi
      .carrinho(true)
      .then((data) => {
        if (cancelado) return
        const d = data as { itens?: ItemCarrinho[]; subtotal?: number }
        setItens(d.itens ?? [])
        setSubtotal(Number(d.subtotal ?? 0))
      })
      .finally(() => {
        if (!cancelado) setCarregando(false)
      })
    authApi
      .sessao()
      .then((s) => {
        if (!cancelado) setSessao(s)
      })
      .catch(() => {
        if (!cancelado) setSessao({ logado: false })
      })
    return () => {
      cancelado = true
    }
  }, [])

  async function alterarQtd(portfolioItemId: string, quantidade: number, skuId?: string | null) {
    await lojaApi.atualizarCarrinho({ portfolioItemId, quantidade, skuId })
    await carregar()
  }

  function irCheckout() {
    if (!sessao?.logado) {
      router.push(urlLogin({ redirect: '/loja/checkout' }))
      return
    }
    router.push('/loja/checkout')
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold">Carrinho da loja InGift</h1>
      {carregando ? (
        <p className="mt-4 text-[var(--texto-muted)]">Carregando…</p>
      ) : itens.length === 0 ? (
        <div className="mt-6">
          <EstadoVazio
            icone={ShoppingCart}
            titulo="Seu carrinho está vazio"
            descricao="Explore a loja e adicione produtos para continuar."
            acao={
              <Link href="/loja">
                <Botao>Ver loja</Botao>
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <ul className="mt-4 space-y-3">
            {itens.map((i) => (
              <li
                key={`${i.portfolioItemId}:${i.skuId ?? ''}`}
                className="flex items-center justify-between gap-4 border-b border-[var(--borda)] py-3"
              >
                <div>
                  <p className="font-medium">{i.titulo}</p>
                  {i.rotuloSku && i.rotuloSku !== 'Padrão' ? (
                    <p className="text-xs text-[var(--texto-muted)]">{i.rotuloSku}</p>
                  ) : null}
                  {i.textoPersonalizado ? (
                    <p className="text-xs text-[var(--texto-muted)]">Texto: {i.textoPersonalizado}</p>
                  ) : null}
                  <p className="text-sm text-[var(--texto-muted)]">
                    {formatarMoeda(i.precoUnitario)} × {i.quantidade}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="rounded border px-2"
                    onClick={() => alterarQtd(i.portfolioItemId, i.quantidade - 1, i.skuId)}
                  >
                    −
                  </button>
                  <span>{i.quantidade}</span>
                  <button
                    type="button"
                    className="rounded border px-2"
                    onClick={() => alterarQtd(i.portfolioItemId, i.quantidade + 1, i.skuId)}
                  >
                    +
                  </button>
                  <span className="min-w-20 text-right font-medium">
                    {formatarMoeda(i.valorTotal)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-between text-lg font-semibold">
            <span>Subtotal</span>
            <span>{formatarMoeda(subtotal)}</span>
          </div>
        </>
      )}

      {itens.length > 0 && !sessao?.logado && (
        <p className="mt-4 text-sm text-[var(--texto-secundario)]">
          É preciso entrar na conta para comprar.{' '}
          <Link href={urlLogin({ redirect: '/loja/checkout' })} className="text-secondary-600 underline">
            Entrar
          </Link>
        </p>
      )}

      {itens.length > 0 && (
        <button
          type="button"
          onClick={irCheckout}
          className="mt-6 inline-block rounded-lg bg-[var(--primaria)] px-6 py-3 text-[var(--primaria-fg)]"
        >
          Finalizar compra
        </button>
      )}
    </div>
  )
}
