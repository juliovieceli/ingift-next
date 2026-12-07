'use client'

import { useCallback, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { Handshake } from 'lucide-react'
import { consignacoesApi } from '@/lib/api'
import { formatarMoeda } from '@/lib/calculadora'
import {
  saldoAReceber,
  valorConsignado,
  type ConsignacaoComResumo,
} from '@/lib/consignacao'
import { Abas } from '@/componentes/ui/Abas'
import { BadgeStatus } from '@/componentes/ui/BadgeStatus'
import { CabecalhoPagina } from '@/componentes/ui/CabecalhoPagina'
import { CampoPesquisa } from '@/componentes/ui/CampoPesquisa'
import { CardLista } from '@/componentes/ui/CardLista'
import { EstadoCarregando } from '@/componentes/ui/EstadoCarregando'
import { EstadoVazio } from '@/componentes/ui/EstadoVazio'
import { PainelFiltros } from '@/componentes/ui/PainelFiltros'
import { usePesquisa } from '@/hooks/usePesquisa'

const FILTROS = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'aberta', rotulo: 'Abertas' },
  { id: 'encerrada', rotulo: 'Encerradas' },
] as const

type FiltroStatus = (typeof FILTROS)[number]['id']

export function PaginaConsignacoes() {
  const router = useRouter()
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>('aberta')

  const consignacoes = useQuery({
    queryKey: ['consignacoes'],
    queryFn: () => consignacoesApi.listar() as Promise<ConsignacaoComResumo[]>,
  })

  const extrairTexto = useCallback(
    (c: ConsignacaoComResumo) =>
      [`#${c.numeroSequencial}`, c.Cliente?.nome ?? '', c.status].join(' '),
    [],
  )

  const { termo, setTermo, filtrados } = usePesquisa(consignacoes.data ?? [], extrairTexto, 200)

  const lista = useMemo(
    () => filtrados.filter((c) => filtroStatus === 'todas' || c.status === filtroStatus),
    [filtrados, filtroStatus],
  )

  return (
    <div>
      <CabecalhoPagina titulo="Consignações" />

      <PainelFiltros className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <CampoPesquisa
          valor={termo}
          onChange={setTermo}
          placeholder="Por #, cliente ou status..."
          className="w-full sm:max-w-xs"
        />
        <Abas
          variante="segmento"
          abas={[...FILTROS]}
          abaAtiva={filtroStatus}
          onMudarAba={(id) => setFiltroStatus(id as FiltroStatus)}
        />
      </PainelFiltros>

      {consignacoes.isLoading ? (
        <EstadoCarregando className="mt-6" />
      ) : lista.length === 0 ? (
        <EstadoVazio
          className="mt-6"
          icone={Handshake}
          titulo="Nenhuma consignação encontrada"
          descricao="Consigne um orçamento produzido/finalizado para iniciar."
        />
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((c) => {
            const saldo = saldoAReceber(c)
            const nPecas = (c.ConsignacaoItem ?? []).length
            return (
              <CardLista
                key={c.id}
                onClick={() => router.push(`/admin/consignacoes/${c.id}`)}
                meta={`#${c.numeroSequencial}`}
                titulo={c.Cliente?.nome ?? '—'}
                badge={
                  <BadgeStatus
                    rotulo={c.status === 'aberta' ? 'Aberta' : 'Encerrada'}
                    variante={c.status === 'aberta' ? 'secundario' : 'muted'}
                  />
                }
                rodapeEsq={
                  <div className="text-xs">
                    <p>
                      {nPecas} {nPecas === 1 ? 'peça' : 'peças'}
                    </p>
                    <p>Consignado {formatarMoeda(valorConsignado(c))}</p>
                  </div>
                }
                rodapeDir={
                  <div className="text-right">
                    <p className="text-xs font-normal text-[var(--texto-muted)]">Saldo a receber</p>
                    <p className={saldo > 0 ? 'text-alerta' : 'text-sucesso'}>{formatarMoeda(saldo)}</p>
                  </div>
                }
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
