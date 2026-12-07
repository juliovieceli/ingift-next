'use client'

import { useQuery } from '@tanstack/react-query'
import { dashboardApi } from '@/lib/api'
import { formatarMoeda } from '@/lib/calculadora'
import { Card } from '@/componentes/ui/Card'

export function PaginaDashboard() {
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.obter(),
  })

  const itens = [
    { rotulo: 'Clientes', valor: dashboard.data?.clientes ?? '—' },
    { rotulo: 'Orçamentos', valor: dashboard.data?.orcamentos ?? '—' },
    { rotulo: 'Estoque baixo', valor: dashboard.data?.estoqueBaixo ?? '—' },
  ]

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-[var(--texto)]">Dashboard</h2>

      <div className="grid gap-4 sm:grid-cols-3">
        {itens.map((item) => (
          <Card key={item.rotulo}>
            <p className="text-sm text-[var(--texto-muted)]">{item.rotulo}</p>
            <p className="mt-1 text-3xl font-bold text-[var(--texto)]">{item.valor}</p>
          </Card>
        ))}
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-secondary-500">
          Financeiro
        </h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <p className="text-sm text-[var(--texto-muted)]">Receitas a receber</p>
            <p className="mt-1 text-2xl font-bold text-sucesso">
              {dashboard.data ? formatarMoeda(dashboard.data.receitasPendentes) : '—'}
            </p>
          </Card>
          <Card>
            <p className="text-sm text-[var(--texto-muted)]">Despesas a pagar</p>
            <p className="mt-1 text-2xl font-bold text-erro">
              {dashboard.data ? formatarMoeda(dashboard.data.despesasPendentes) : '—'}
            </p>
          </Card>
          <Card>
            <p className="text-sm text-[var(--texto-muted)]">Saldo em caixa</p>
            <p className={`mt-1 text-2xl font-bold ${(dashboard.data?.saldoCaixa ?? 0) >= 0 ? 'text-[var(--texto)]' : 'text-erro'}`}>
              {dashboard.data ? formatarMoeda(dashboard.data.saldoCaixa) : '—'}
            </p>
          </Card>
        </div>
      </div>
    </div>
  )
}
