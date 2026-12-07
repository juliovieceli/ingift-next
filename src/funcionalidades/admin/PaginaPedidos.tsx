'use client'

import { useCallback, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { formatarMoeda } from '@/lib/calculadora'
import { clientesApi, pedidosApi } from '@/lib/api'
import { Abas } from '@/componentes/ui/Abas'
import { BadgeStatus } from '@/componentes/ui/BadgeStatus'
import { Botao } from '@/componentes/ui/Botao'
import { CabecalhoPagina } from '@/componentes/ui/CabecalhoPagina'
import { CampoPesquisa } from '@/componentes/ui/CampoPesquisa'
import { CardLista } from '@/componentes/ui/CardLista'
import { Modal } from '@/componentes/ui/Modal'
import { PainelFiltros } from '@/componentes/ui/PainelFiltros'
import { RodapeModal } from '@/componentes/ui/RodapeModal'
import { TabelaDados } from '@/componentes/ui/TabelaDados'
import { useOrdenacaoPaginacao } from '@/hooks/useOrdenacaoPaginacao'
import { usePesquisa } from '@/hooks/usePesquisa'

type PedidoLista = {
  id: string
  numeroSequencial: number
  origem: string
  tipo?: string
  precoTotal: number
  criadoEm: string
  Cliente?: { id: string; nome: string; email: string | null }
  PedidoVendaStatus?: { codigo: string; nome: string; cor: string | null }
}

const ROTULOS_ORIGEM: Record<string, string> = {
  loja: 'Loja',
  marketplace: 'Marketplace',
  orcamento: 'Orçamento',
  interno: 'Interno',
}

const ROTULOS_TIPO: Record<string, string> = {
  orcamento: 'Orçamento',
  pedido_venda: 'Pedido de venda',
  consignacao: 'Consignação',
}

type Aba = 'todos' | 'orcamento' | 'pedido_venda' | 'consignacao'

export function PaginaPedidos() {
  const router = useRouter()
  const search = useSearchParams()
  const qc = useQueryClient()
  const abaInicial = (search.get('tipo') as Aba) || 'todos'
  const [aba, setAba] = useState<Aba>(
    ['orcamento', 'pedido_venda', 'consignacao'].includes(abaInicial) ? abaInicial : 'todos',
  )
  const [statusFiltro, setStatusFiltro] = useState(search.get('status') ?? '')
  const [modalNovo, setModalNovo] = useState(false)
  const [clienteId, setClienteId] = useState('')
  const [erro, setErro] = useState('')

  const pedidos = useQuery({
    queryKey: ['pedidos', aba, statusFiltro],
    queryFn: () =>
      pedidosApi.listar({
        ...(aba === 'todos' ? {} : { tipo: aba }),
        ...(statusFiltro ? { status: statusFiltro } : {}),
      }) as Promise<PedidoLista[]>,
  })

  const statusLista = useQuery({
    queryKey: ['pedido-status', aba === 'todos' ? 'pedido_venda' : aba],
    queryFn: () =>
      pedidosApi.listarStatus(aba === 'todos' ? 'pedido_venda' : aba) as Promise<
        { id: string; codigo: string; nome: string }[]
      >,
  })

  const clientes = useQuery({
    queryKey: ['clientes-ativos'],
    queryFn: () => clientesApi.listarAtivos() as Promise<{ id: string; nome: string }[]>,
    enabled: modalNovo,
  })

  const criar = useMutation({
    mutationFn: async () => {
      if (!clienteId) throw new Error('Selecione o cliente')
      return pedidosApi.criarOrcamento(clienteId)
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ['pedidos'] })
      setModalNovo(false)
      router.push(`/admin/pedidos/${id}`)
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao criar'),
  })

  const extrairTexto = useCallback((p: PedidoLista) => {
    return [
      `#${p.numeroSequencial}`,
      p.Cliente?.nome ?? '',
      p.Cliente?.email ?? '',
      ROTULOS_ORIGEM[p.origem] ?? p.origem,
      ROTULOS_TIPO[p.tipo ?? ''] ?? '',
      p.PedidoVendaStatus?.nome ?? '',
      new Date(p.criadoEm).toLocaleDateString('pt-BR'),
    ].join(' ')
  }, [])

  const { termo, setTermo, filtrados } = usePesquisa(pedidos.data ?? [], extrairTexto, 200)
  const tabela = useOrdenacaoPaginacao(filtrados, 'criadoEm', 'desc')

  const dadosComSort = useMemo(
    () =>
      tabela.dadosPaginados.map((p) => ({
        ...p,
        criadoEmSort: new Date(p.criadoEm).getTime(),
      })),
    [tabela.dadosPaginados],
  )

  const irDetalhe = useCallback(
    (p: PedidoLista) => router.push(`/admin/pedidos/${p.id}`),
    [router],
  )

  const abas: { id: Aba; rotulo: string }[] = [
    { id: 'todos', rotulo: 'Todos' },
    { id: 'orcamento', rotulo: 'Orçamentos' },
    { id: 'pedido_venda', rotulo: 'Pedidos de venda' },
    { id: 'consignacao', rotulo: 'Consignados' },
  ]

  const renderCard = useCallback(
    (p: PedidoLista) => (
      <CardLista
        onClick={() => irDetalhe(p)}
        meta={`#${p.numeroSequencial}`}
        titulo={p.Cliente?.nome ?? '—'}
        subtitulo={`${ROTULOS_TIPO[p.tipo ?? ''] ?? p.tipo ?? '—'} · ${ROTULOS_ORIGEM[p.origem] ?? p.origem}`}
        badge={
          <BadgeStatus
            rotulo={p.PedidoVendaStatus?.nome ?? '—'}
            cor={p.PedidoVendaStatus?.cor ?? undefined}
          />
        }
        rodapeEsq={new Date(p.criadoEm).toLocaleDateString('pt-BR')}
        rodapeDir={<span className="text-sucesso">{formatarMoeda(Number(p.precoTotal))}</span>}
      />
    ),
    [irDetalhe],
  )

  return (
    <div>
      <CabecalhoPagina
        titulo="Pedidos"
        acoes={
          <>
            <Link href="/admin/modelos">
              <Botao type="button" variante="fantasma">
                Modelos
              </Botao>
            </Link>
            <Botao
              type="button"
              onClick={() => {
                setErro('')
                setClienteId('')
                setModalNovo(true)
              }}
            >
              Novo orçamento
            </Botao>
          </>
        }
      />

      <Abas
        className="mt-4"
        variante="pills"
        abas={abas}
        abaAtiva={aba}
        onMudarAba={(id) => {
          setAba(id as typeof aba)
          const sp = new URLSearchParams()
          if (id !== 'todos') sp.set('tipo', id)
          if (statusFiltro) sp.set('status', statusFiltro)
          const qs = sp.toString()
          router.replace(qs ? `/admin/pedidos?${qs}` : '/admin/pedidos')
        }}
      />

      <PainelFiltros>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          <span className="text-[var(--texto-secundario)]">Pesquisar</span>
          <CampoPesquisa
            valor={termo}
            onChange={setTermo}
            placeholder="Por #, cliente, tipo, origem ou status..."
            className="w-full max-w-none"
          />
        </label>
        <label className="flex w-full flex-col gap-1 text-sm sm:w-56">
          <span className="text-[var(--texto-secundario)]">Status</span>
          <select
            value={statusFiltro}
            onChange={(e) => {
              const v = e.target.value
              setStatusFiltro(v)
              const sp = new URLSearchParams()
              if (aba !== 'todos') sp.set('tipo', aba)
              if (v) sp.set('status', v)
              const qs = sp.toString()
              router.replace(qs ? `/admin/pedidos?${qs}` : '/admin/pedidos')
            }}
            className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
          >
            <option value="">Todos</option>
            {(statusLista.data ?? []).map((s) => (
              <option key={s.codigo} value={s.codigo}>
                {s.nome}
              </option>
            ))}
          </select>
        </label>
      </PainelFiltros>

      <div className="mt-6">
        <TabelaDados
          idTabela="pedidos-lista"
          colunasPadraoMobile={[
            'numeroSequencial',
            'cliente',
            'tipo',
            'precoTotal',
            'status',
            'criadoEmSort',
            'acoes',
          ]}
          renderCard={renderCard}
          colunas={[
            {
              id: 'numeroSequencial',
              rotulo: '#',
              ordenavel: true,
              obrigatoria: true,
              render: (p) => `#${p.numeroSequencial}`,
            },
            {
              id: 'cliente',
              rotulo: 'Cliente',
              ordenavel: true,
              obrigatoria: true,
              render: (p) => p.Cliente?.nome ?? '—',
            },
            {
              id: 'tipo',
              rotulo: 'Tipo',
              render: (p) => ROTULOS_TIPO[p.tipo ?? ''] ?? p.tipo ?? '—',
            },
            {
              id: 'origem',
              rotulo: 'Origem',
              render: (p) => ROTULOS_ORIGEM[p.origem] ?? p.origem,
            },
            {
              id: 'status',
              rotulo: 'Status',
              render: (p) => (
                <span
                  className="rounded-full px-2 py-0.5 text-xs"
                  style={
                    p.PedidoVendaStatus?.cor
                      ? {
                          backgroundColor: `${p.PedidoVendaStatus.cor}22`,
                          color: p.PedidoVendaStatus.cor,
                        }
                      : undefined
                  }
                >
                  {p.PedidoVendaStatus?.nome ?? '—'}
                </span>
              ),
            },
            {
              id: 'precoTotal',
              rotulo: 'Total',
              ordenavel: true,
              render: (p) => (
                <span className="font-medium">{formatarMoeda(Number(p.precoTotal))}</span>
              ),
            },
            {
              id: 'criadoEmSort',
              rotulo: 'Data',
              ordenavel: true,
              render: (p) => new Date(p.criadoEm).toLocaleDateString('pt-BR'),
            },
            {
              id: 'acoes',
              rotulo: '',
              obrigatoria: true,
              ocultavel: false,
              exibirNoCard: false,
              render: (p) => (
                <Link
                  href={`/admin/pedidos/${p.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex min-h-8 items-center text-sm text-secondary-600 hover:underline"
                >
                  Abrir
                </Link>
              ),
            },
          ]}
          dados={dadosComSort}
          chave={(p) => p.id}
          ordenacao={tabela.ordenacao}
          onOrdenar={tabela.alternarOrdenacao}
          onLinhaClick={irDetalhe}
          pagina={tabela.pagina}
          totalPaginas={tabela.totalPaginas}
          totalItens={tabela.totalItens}
          itensPorPagina={tabela.itensPorPagina}
          onPagina={tabela.irParaPagina}
          onItensPorPagina={tabela.setItensPorPagina}
          vazio="Nenhum pedido encontrado."
        />
      </div>

      <Modal aberto={modalNovo} onFechar={() => setModalNovo(false)} titulo="Novo orçamento" largura="md">
        <div className="space-y-4">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--texto-secundario)]">Cliente</span>
            <select
              value={clienteId}
              onChange={(e) => setClienteId(e.target.value)}
              className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
            >
              <option value="">Selecione...</option>
              {(clientes.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          {erro && <p className="text-sm text-erro">{erro}</p>}
          <RodapeModal
            onCancelar={() => setModalNovo(false)}
            onConfirmar={() => criar.mutate()}
            tipoConfirmar="button"
            rotuloConfirmar={criar.isPending ? 'Criando...' : 'Criar'}
            confirmando={criar.isPending}
            desabilitado={!clienteId}
          />
        </div>
      </Modal>
    </div>
  )
}
