'use client'

import { useCallback, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { formatarMoeda } from '@/lib/calculadora'
import { prePedidosApi } from '@/lib/api'
import { Botao } from '@/componentes/ui/Botao'
import { CampoPesquisa } from '@/componentes/ui/CampoPesquisa'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import { PainelFiltros } from '@/componentes/ui/PainelFiltros'
import { TabelaDados } from '@/componentes/ui/TabelaDados'
import { useOrdenacaoPaginacao } from '@/hooks/useOrdenacaoPaginacao'
import { usePesquisa } from '@/hooks/usePesquisa'

type PrePedidoItem = {
  id: string
  descricao: string
  quantidade: number
  precoUnitario: number
  valorTotal: number
}

type PrePedidoLista = {
  id: string
  origem?: string
  marketplace: string
  numeroSequencial?: number
  nomeComprador: string | null
  emailComprador: string | null
  telefoneComprador: string | null
  status: string
  valorTotal: number
  criadoEm: string
  pedidoVendaId: string | null
  Cliente?: { nome?: string; email?: string }
  PrePedidoItem?: PrePedidoItem[]
  PrePedidoMarketplaceItem?: PrePedidoItem[]
}

const ROTULOS_STATUS: Record<string, string> = {
  pendente: 'Pendente',
  aceito: 'Aceito',
  recusado: 'Recusado',
  aguardando_pagamento: 'Aguardando pagamento',
  pedido_pago: 'Pagamento confirmado',
  convertido: 'Convertido',
  cancelado: 'Cancelado',
  expirado: 'Expirado',
}

export function PaginaPrePedidos() {
  const router = useRouter()
  const qc = useQueryClient()
  const [modalRecusar, setModalRecusar] = useState<PrePedidoLista | null>(null)
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')

  const prePedidos = useQuery({
    queryKey: ['pre-pedidos'],
    queryFn: () => prePedidosApi.listar() as Promise<PrePedidoLista[]>,
  })

  const converter = useMutation({
    mutationFn: (id: string) => prePedidosApi.converter(id),
    onSuccess: (pedidoId) => {
      qc.invalidateQueries({ queryKey: ['pre-pedidos'] })
      if (pedidoId) router.push(`/admin/pedidos/${pedidoId}`)
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao converter'),
  })

  const aceitar = useMutation({
    mutationFn: (id: string) => prePedidosApi.aceitar(id),
    onSuccess: (pedidoId) => {
      qc.invalidateQueries({ queryKey: ['pre-pedidos'] })
      if (pedidoId) router.push(`/admin/pedidos/${pedidoId}`)
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao aceitar'),
  })

  const recusar = useMutation({
    mutationFn: async () => {
      if (!modalRecusar) throw new Error('Pré-pedido inválido')
      await prePedidosApi.recusar(modalRecusar.id, motivo || undefined)
    },
    onSuccess: () => {
      setModalRecusar(null)
      setMotivo('')
      setErro('')
      qc.invalidateQueries({ queryKey: ['pre-pedidos'] })
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao recusar'),
  })

  const extrairTexto = useCallback((p: PrePedidoLista) => {
    const itens = (p.PrePedidoItem ?? p.PrePedidoMarketplaceItem ?? [])
      .map((i) => i.descricao)
      .join(' ')
    const comprador =
      p.nomeComprador ?? (p.Cliente as { nome?: string } | undefined)?.nome ?? ''
    return [
      p.origem ?? p.marketplace,
      p.marketplace,
      comprador,
      p.emailComprador ?? '',
      ROTULOS_STATUS[p.status] ?? p.status,
      itens,
      new Date(p.criadoEm).toLocaleDateString('pt-BR'),
    ].join(' ')
  }, [])

  const { termo, setTermo, filtrados } = usePesquisa(prePedidos.data ?? [], extrairTexto, 200)
  const tabela = useOrdenacaoPaginacao(filtrados, 'criadoEm', 'desc')

  const dadosComSort = useMemo(
    () =>
      tabela.dadosPaginados.map((p) => ({
        ...p,
        criadoEmSort: new Date(p.criadoEm).getTime(),
      })),
    [tabela.dadosPaginados]
  )

  const renderCard = useCallback(
    (p: PrePedidoLista) => {
      const comprador =
        p.nomeComprador ?? (p.Cliente as { nome?: string } | undefined)?.nome ?? '—'
      const isLoja = p.origem === 'loja' || p.marketplace === 'loja'
      return (
      <div className="rounded-xl border border-[var(--borda)] bg-[var(--superficie)] p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-[var(--texto-muted)]">
              {isLoja ? 'Loja' : p.marketplace}
              {p.numeroSequencial ? ` · #${p.numeroSequencial}` : ''}
            </p>
            <p className="font-medium text-[var(--texto)]">{comprador}</p>
            {(p.emailComprador || (p.Cliente as { email?: string })?.email) && (
              <p className="mt-0.5 truncate text-xs text-[var(--texto-muted)]">
                {p.emailComprador ?? (p.Cliente as { email?: string })?.email}
              </p>
            )}
          </div>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
              p.status === 'pedido_pago' || p.status === 'pendente'
                ? 'bg-alerta/20 text-alerta'
                : p.status === 'aceito' || p.status === 'convertido'
                  ? 'bg-sucesso/20 text-sucesso'
                  : 'bg-erro/20 text-erro'
            }`}
          >
            {ROTULOS_STATUS[p.status] ?? p.status}
          </span>
        </div>
        <div className="mt-3 flex items-end justify-between gap-2">
          <p className="text-sm text-[var(--texto-muted)]">
            {new Date(p.criadoEm).toLocaleDateString('pt-BR')}
          </p>
          <p className="text-lg font-bold text-sucesso">{formatarMoeda(Number(p.valorTotal))}</p>
        </div>
        {isLoja && p.status === 'pedido_pago' && (
          <div className="mt-3">
            <Botao
              className="w-full"
              onClick={() => converter.mutate(p.id)}
              disabled={converter.isPending}
            >
              Converter em pedido
            </Botao>
          </div>
        )}
        {!isLoja && p.status === 'pendente' && (
          <div className="mt-3 flex gap-2">
            <Botao
              className="flex-1"
              onClick={() => aceitar.mutate(p.id)}
              disabled={aceitar.isPending}
            >
              Aceitar
            </Botao>
            <Botao
              className="flex-1"
              variante="fantasma"
              onClick={() => {
                setErro('')
                setMotivo('')
                setModalRecusar(p)
              }}
            >
              Recusar
            </Botao>
          </div>
        )}
        {p.pedidoVendaId && (
          <Link
            href={`/admin/pedidos/${p.pedidoVendaId}`}
            className="mt-2 block text-sm text-secondary-600 hover:underline"
          >
            Ver pedido
          </Link>
        )}
      </div>
    )},
    [aceitar, converter]
  )

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-[var(--texto)]">Pré-pedidos</h2>
      </div>

      <PainelFiltros>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          <span className="text-[var(--texto-secundario)]">Pesquisar</span>
          <CampoPesquisa
            valor={termo}
            onChange={setTermo}
            placeholder="Por marketplace, comprador ou item..."
            className="w-full max-w-none"
          />
        </label>
      </PainelFiltros>

      <div className="mt-6">
        <TabelaDados
          idTabela="pre-pedidos-lista"
          colunasPadraoMobile={[
            'marketplace',
            'comprador',
            'valorTotal',
            'status',
            'criadoEmSort',
            'acoes',
          ]}
          renderCard={renderCard}
          colunas={[
            {
              id: 'marketplace',
              rotulo: 'Marketplace',
              ordenavel: true,
              obrigatoria: true,
              render: (p) => p.marketplace,
            },
            {
              id: 'comprador',
              rotulo: 'Comprador',
              ordenavel: true,
              obrigatoria: true,
              render: (p) => p.nomeComprador ?? '—',
            },
            {
              id: 'email',
              rotulo: 'E-mail',
              render: (p) => p.emailComprador ?? '—',
            },
            {
              id: 'status',
              rotulo: 'Status',
              render: (p) => (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    p.status === 'pendente'
                      ? 'bg-alerta/20 text-alerta'
                      : p.status === 'aceito'
                        ? 'bg-sucesso/20 text-sucesso'
                        : 'bg-erro/20 text-erro'
                  }`}
                >
                  {ROTULOS_STATUS[p.status]}
                </span>
              ),
            },
            {
              id: 'valorTotal',
              rotulo: 'Total',
              ordenavel: true,
              render: (p) => (
                <span className="font-medium">{formatarMoeda(Number(p.valorTotal))}</span>
              ),
            },
            {
              id: 'criadoEmSort',
              rotulo: 'Recebido em',
              ordenavel: true,
              render: (p) => new Date(p.criadoEm).toLocaleDateString('pt-BR'),
            },
            {
              id: 'acoes',
              rotulo: '',
              obrigatoria: true,
              ocultavel: false,
              exibirNoCard: false,
              render: (p) => {
                const isLoja = p.origem === 'loja' || p.marketplace === 'loja'
                return (
                <div className="flex flex-wrap gap-2">
                  {isLoja && p.status === 'pedido_pago' && (
                    <button
                      type="button"
                      onClick={() => converter.mutate(p.id)}
                      disabled={converter.isPending}
                      className="text-sm text-sucesso hover:underline disabled:opacity-50"
                    >
                      Converter
                    </button>
                  )}
                  {!isLoja && p.status === 'pendente' && (
                    <>
                      <button
                        type="button"
                        onClick={() => aceitar.mutate(p.id)}
                        disabled={aceitar.isPending}
                        className="text-sm text-sucesso hover:underline disabled:opacity-50"
                      >
                        Aceitar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setErro('')
                          setMotivo('')
                          setModalRecusar(p)
                        }}
                        className="text-sm text-erro hover:underline"
                      >
                        Recusar
                      </button>
                    </>
                  )}
                  {p.pedidoVendaId && (
                    <Link
                      href={`/admin/pedidos/${p.pedidoVendaId}`}
                      className="text-sm text-secondary-600 hover:underline"
                    >
                      Ver pedido
                    </Link>
                  )}
                </div>
              )},
            },
          ]}
          dados={dadosComSort}
          chave={(p) => p.id}
          ordenacao={tabela.ordenacao}
          onOrdenar={tabela.alternarOrdenacao}
          pagina={tabela.pagina}
          totalPaginas={tabela.totalPaginas}
          totalItens={tabela.totalItens}
          itensPorPagina={tabela.itensPorPagina}
          onPagina={tabela.irParaPagina}
          onItensPorPagina={tabela.setItensPorPagina}
          vazio="Nenhum pré-pedido encontrado."
        />
      </div>

      <Modal
        aberto={Boolean(modalRecusar)}
        onFechar={() => {
          setModalRecusar(null)
          setErro('')
        }}
        titulo="Recusar pré-pedido"
        largura="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--texto-muted)]">
            Recusar pré-pedido de <strong>{modalRecusar?.nomeComprador ?? '—'}</strong>?
          </p>
          <Input
            rotulo="Motivo (opcional)"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          {erro && <p className="text-sm text-erro">{erro}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Botao type="button" variante="fantasma" onClick={() => setModalRecusar(null)}>
              Cancelar
            </Botao>
            <Botao
              type="button"
              onClick={() => recusar.mutate()}
              disabled={recusar.isPending}
              className="bg-erro hover:bg-erro/90"
            >
              {recusar.isPending ? 'Recusando...' : 'Recusar'}
            </Botao>
          </div>
        </div>
      </Modal>
    </div>
  )
}
