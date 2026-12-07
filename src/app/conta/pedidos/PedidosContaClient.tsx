'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Package, ShoppingBag } from 'lucide-react'
import { formatarMoeda } from '@/lib/calculadora'
import { contaApi } from '@/lib/api'
import { EstadoVazio } from '@/componentes/ui/EstadoVazio'

const ROTULOS: Record<string, string> = {
  aguardando_pagamento: 'Aguardando pagamento',
  pedido_pago: 'Pagamento confirmado',
  convertido: 'Convertido em pedido',
  cancelado: 'Cancelado',
  expirado: 'Expirado',
}

export default function PedidosContaPage() {
  const params = useSearchParams()
  const [prePedidos, setPrePedidos] = useState<Record<string, unknown>[]>([])
  const [pedidos, setPedidos] = useState<Record<string, unknown>[]>([])
  const sucesso = params.get('sucesso') === '1'

  useEffect(() => {
    let cancelado = false
    contaApi.compras().then((data) => {
      if (cancelado) return
      setPrePedidos((data.prePedidos as Record<string, unknown>[]) ?? [])
      setPedidos((data.pedidos as Record<string, unknown>[]) ?? [])
    })
    return () => {
      cancelado = true
    }
  }, [params])

  const pendentes = prePedidos.filter((p) => p.status !== 'convertido')

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Minhas compras</h1>
        <Link href="/conta/perfil" className="text-sm text-[var(--primaria)]">
          Meu perfil
        </Link>
      </div>

      {sucesso && (
        <p className="mt-4 rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm">
          Pagamento recebido! Assim que confirmarmos, você verá o status atualizado abaixo.
        </p>
      )}

      <h2 className="mt-8 text-lg font-semibold">Compras em andamento</h2>
      {pendentes.length === 0 ? (
        <EstadoVazio className="mt-3" compacto icone={ShoppingBag} titulo="Nenhuma compra pendente." />
      ) : (
        <ul className="mt-3 space-y-3">
          {pendentes.map((p) => (
            <li key={String(p.id)} className="rounded-lg border border-[var(--borda)] p-4">
              <div className="flex justify-between">
                <span className="font-medium">Compra #{String(p.numeroSequencial)}</span>
                <span>{formatarMoeda(Number(p.valorTotal))}</span>
              </div>
              <p className="text-sm text-[var(--texto-muted)]">
                {ROTULOS[String(p.status)] ?? String(p.status)}
              </p>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-8 text-lg font-semibold">Pedidos</h2>
      {pedidos.length === 0 ? (
        <EstadoVazio className="mt-3" compacto icone={Package} titulo="Nenhum pedido ainda." />
      ) : (
        <ul className="mt-3 space-y-3">
          {pedidos.map((p) => (
            <li key={String(p.id)} className="rounded-lg border border-[var(--borda)] p-4">
              <div className="flex justify-between">
                <span className="font-medium">Pedido #{String(p.numeroSequencial)}</span>
                <span>{formatarMoeda(Number(p.precoTotal))}</span>
              </div>
              <p className="text-sm text-[var(--texto-muted)]">
                {(p.PedidoVendaStatus as { nome?: string })?.nome ?? '—'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
