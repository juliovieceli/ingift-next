'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Package, User } from 'lucide-react'
import { formatarMoeda } from '@/lib/calculadora'
import { pedidosApi } from '@/lib/api'
import { Botao } from '@/componentes/ui/Botao'
import { Card } from '@/componentes/ui/Card'
import { EstadoVazio } from '@/componentes/ui/EstadoVazio'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import { ModalConfirmacao } from '@/componentes/ui/ModalConfirmacao'
import { MenuAcoesLinha } from '@/componentes/ui/MenuAcoesLinha'
import { ModalPagamentoPedido } from '@/funcionalidades/admin/modais/ModalPagamentoPedido'
import { ModalEditarItemPedido } from '@/funcionalidades/admin/modais/ModalEditarItemPedido'
import { ModalCalculadora } from '@/funcionalidades/admin/modais/ModalCalculadora'
import type { PedidoItemComComposicao } from '@/lib/pedidoItem'

type PedidoDetalhe = {
  id: string
  numeroSequencial: number
  origem: string
  tipo?: string
  travado?: boolean
  consignacaoId?: string | null
  precoTotal: number
  valorFrete: number
  valorDesconto: number
  observacoes: string | null
  criadoEm: string
  orcamentoId: string | null
  statusPedidoVendaId: string
  Cliente?: { nome: string; email: string | null; telefone: string | null }
  PedidoVendaStatus?: { id: string; codigo: string; nome: string; cor: string | null }
  PedidoVendaItem?: PedidoItemComComposicao[]
  PedidoVendaPagamento?: {
    id: string
    provider: string
    status: string
    valor: number
    criadoEm: string
  }[]
  PedidoVendaStatusHistorico?: {
    id: string
    alteradoEm: string
    observacoes: string | null
    statusNovoId?: { codigo: string; nome: string }
  }[]
}

const ROTULOS_ORIGEM: Record<string, string> = {
  loja: 'Loja online',
  marketplace: 'Marketplace',
  orcamento: 'Orçamento',
  interno: 'Interno',
}

const ROTULOS_TIPO: Record<string, string> = {
  orcamento: 'Orçamento',
  pedido_venda: 'Pedido de venda',
  consignacao: 'Consignação',
}

export function PaginaDetalhePedido({ id }: { id: string }) {
  const router = useRouter()
  const qc = useQueryClient()
  const [modalStatus, setModalStatus] = useState(false)
  const [modalPagamento, setModalPagamento] = useState(false)
  const [modalConsignar, setModalConsignar] = useState(false)
  const [urlEtiqueta, setUrlEtiqueta] = useState<string | null>(null)
  const [itemEditarSimples, setItemEditarSimples] = useState<PedidoItemComComposicao | null>(null)
  const [calc, setCalc] = useState<{
    aberto: boolean
    tipo: 'peca' | 'avulso'
    item: PedidoItemComComposicao | null
  }>({
    aberto: false,
    tipo: 'peca',
    item: null,
  })
  const [novoStatusId, setNovoStatusId] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [erro, setErro] = useState('')

  const pedido = useQuery({
    queryKey: ['pedido', id],
    queryFn: () => pedidosApi.obter(id) as Promise<PedidoDetalhe>,
  })

  const statusLista = useQuery({
    queryKey: ['pedido-status', pedido.data?.tipo],
    queryFn: () =>
      pedidosApi.listarStatus(pedido.data?.tipo) as Promise<
        { id: string; codigo: string; nome: string; cor: string | null }[]
      >,
    enabled: Boolean(pedido.data?.tipo),
  })

  const converterVenda = useMutation({
    mutationFn: () => pedidosApi.converterParaVenda(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pedido', id] })
      qc.invalidateQueries({ queryKey: ['pedidos'] })
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao converter'),
  })

  const consignar = useMutation({
    mutationFn: () => pedidosApi.consignar(id),
    onSuccess: (consignacaoId) => {
      setModalConsignar(false)
      qc.invalidateQueries({ queryKey: ['pedido', id] })
      qc.invalidateQueries({ queryKey: ['pedidos'] })
      router.push(`/admin/consignacoes/${consignacaoId}`)
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao consignar'),
  })

  const emitirEtiqueta = useMutation({
    mutationFn: () => pedidosApi.emitirEtiqueta(id),
    onSuccess: (res) => {
      setErro('')
      setUrlEtiqueta(res.urlEtiqueta ?? null)
      qc.invalidateQueries({ queryKey: ['pedido', id] })
      qc.invalidateQueries({ queryKey: ['pedidos'] })
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao emitir etiqueta'),
  })

  const atualizarModelo = useMutation({
    mutationFn: (itemId: string) => pedidosApi.atualizarPrecosModelo(id, itemId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pedido', id] }),
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao atualizar preços'),
  })

  const alterarStatus = useMutation({
    mutationFn: async () => {
      if (!novoStatusId) throw new Error('Selecione um status')
      await pedidosApi.atualizarStatus(id, novoStatusId, observacoes || undefined)
    },
    onSuccess: () => {
      setErro('')
      setModalStatus(false)
      setObservacoes('')
      qc.invalidateQueries({ queryKey: ['pedido', id] })
      qc.invalidateQueries({ queryKey: ['pedidos'] })
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao alterar status'),
  })

  const p = pedido.data
  if (pedido.isLoading) return <p className="text-[var(--texto-muted)]">Carregando...</p>
  if (!p) return <p className="text-erro">Pedido não encontrado.</p>

  const statusCor = p.PedidoVendaStatus?.cor
  const itens = p.PedidoVendaItem ?? []
  const pagamentos = p.PedidoVendaPagamento ?? []
  const historico = [...(p.PedidoVendaStatusHistorico ?? [])].sort(
    (a, b) => new Date(b.alteradoEm).getTime() - new Date(a.alteradoEm).getTime()
  )
  const ehOrcamento = p.tipo === 'orcamento'
  const podeEditarItens =
    !p.travado &&
    (ehOrcamento ||
      (p.PedidoVendaStatus?.codigo === 'aguardando_pagamento' &&
        !pagamentos.some((pg) => pg.status === 'confirmado')))
  const valorFreteItens = itens
    .filter((i) => i.tipo === 'frete')
    .reduce((s, i) => s + (Number(i.valorTotal) || 0), 0)
  const valorFrete = valorFreteItens > 0 ? valorFreteItens : Number(p.valorFrete) || 0

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => router.push('/admin/pedidos')}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--texto-muted)] transition hover:text-[var(--texto)]"
      >
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>

      {erro && (
        <p className="rounded-lg border border-erro/30 bg-erro/10 px-3 py-2 text-sm text-erro">{erro}</p>
      )}

      <Card className="p-0">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--texto-muted)]">
              {ROTULOS_TIPO[p.tipo ?? ''] ?? 'Pedido'} #{p.numeroSequencial}
            </p>
            {p.Cliente?.nome && (
              <p className="flex items-center gap-2 text-xl font-semibold text-[var(--texto)]">
                <User className="h-5 w-5 text-[var(--texto-muted)]" />
                {p.Cliente.nome}
              </p>
            )}
            <p className="text-sm text-[var(--texto-muted)]">
              Tipo: {ROTULOS_TIPO[p.tipo ?? ''] ?? p.tipo ?? '—'} · Origem:{' '}
              {ROTULOS_ORIGEM[p.origem] ?? p.origem} · {new Date(p.criadoEm).toLocaleString('pt-BR')}
            </p>
            {p.consignacaoId && (
              <Link
                href={`/admin/consignacoes/${p.consignacaoId}`}
                className="text-sm text-secondary-600 hover:underline"
              >
                Ver consignação
              </Link>
            )}
          </div>
          <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:items-end">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
              {ehOrcamento && (
                <>
                  <Botao
                    type="button"
                    onClick={() => converterVenda.mutate()}
                    disabled={converterVenda.isPending || itens.length === 0}
                  >
                    {converterVenda.isPending ? 'Convertendo...' : 'Converter em venda'}
                  </Botao>
                  <Botao
                    type="button"
                    variante="fantasma"
                    onClick={() => {
                      setErro('')
                      setModalConsignar(true)
                    }}
                    disabled={consignar.isPending || itens.length === 0}
                  >
                    Consignar
                  </Botao>
                </>
              )}
              {p.PedidoVendaStatus?.codigo === 'aguardando_pagamento' && (
                <Botao type="button" onClick={() => setModalPagamento(true)}>
                  Registrar pagamento
                </Botao>
              )}
              {p.PedidoVendaStatus?.codigo === 'precisa_etiqueta' && (
                <Botao
                  type="button"
                  onClick={() => emitirEtiqueta.mutate()}
                  disabled={emitirEtiqueta.isPending}
                >
                  {emitirEtiqueta.isPending ? 'Emitindo etiqueta...' : 'Emitir etiqueta SuperFrete'}
                </Botao>
              )}
              {!ehOrcamento && (
                <Botao type="button" variante="fantasma" onClick={() => setModalStatus(true)}>
                  Alterar status
                </Botao>
              )}
            </div>
            <div className="rounded-xl bg-sucesso/10 px-5 py-3 sm:text-right">
              <p className="text-xs font-medium uppercase tracking-wider text-sucesso/80">Total</p>
              <p className="text-3xl font-bold tabular-nums text-sucesso">
                {formatarMoeda(Number(p.precoTotal))}
              </p>
            </div>
            <span
              className="self-start rounded-full px-3 py-1 text-sm font-medium sm:self-end"
              style={
                statusCor
                  ? { backgroundColor: `${statusCor}22`, color: statusCor }
                  : undefined
              }
            >
              {p.PedidoVendaStatus?.nome}
            </span>
          </div>
        </div>
      </Card>

      <Card className="p-0">
        <div className="flex items-center justify-between border-b border-[var(--borda)] px-5 py-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-secondary-500">Itens</h3>
          {ehOrcamento && podeEditarItens && (
            <div className="flex gap-2">
              <Botao
                type="button"
                onClick={() => setCalc({ aberto: true, tipo: 'peca', item: null })}
              >
                + Peça
              </Botao>
              <Botao
                type="button"
                variante="fantasma"
                onClick={() => setCalc({ aberto: true, tipo: 'avulso', item: null })}
              >
                + Avulso
              </Botao>
            </div>
          )}
        </div>
        {itens.length === 0 ? (
          <EstadoVazio className="m-4" compacto icone={Package} titulo="Nenhum item." />
        ) : (
          <div className="divide-y divide-[var(--borda)]">
            {itens.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-[var(--texto)]">{item.descricao}</p>
                    {item.tipo === 'frete' && (
                      <span className="rounded-full bg-alerta/15 px-2 py-0.5 text-xs font-medium text-alerta">
                        Frete
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--texto-muted)]">
                    Qtd {item.quantidade} · {formatarMoeda(Number(item.precoUnitario))} un.
                  </p>
                </div>
                <span className="font-medium tabular-nums text-sucesso">
                  {formatarMoeda(Number(item.valorTotal))}
                </span>
                {podeEditarItens && (
                  <MenuAcoesLinha
                    acoes={[
                      {
                        rotulo: 'Editar',
                        onClick: () => {
                          if (item.tipo === 'peca' || item.tipo === 'avulso') {
                            setCalc({
                              aberto: true,
                              tipo: item.tipo,
                              item,
                            })
                          } else {
                            setItemEditarSimples(item)
                          }
                        },
                      },
                      ...(item.modeloId
                        ? [
                            {
                              rotulo: 'Atualizar preços do modelo',
                              onClick: () => atualizarModelo.mutate(item.id),
                            },
                          ]
                        : []),
                    ]}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {pagamentos.length > 0 && (
        <Card className="p-0">
          <div className="border-b border-[var(--borda)] px-5 py-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
              Pagamentos
            </h3>
          </div>
          <div className="divide-y divide-[var(--borda)]">
            {pagamentos.map((pg) => (
              <div key={pg.id} className="flex flex-wrap justify-between gap-2 px-5 py-3 text-sm">
                <span className="text-[var(--texto-secundario)]">
                  {pg.provider} · {pg.status}
                </span>
                <span className="font-medium">{formatarMoeda(Number(pg.valor))}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {historico.length > 0 && (
        <Card className="p-0">
          <div className="border-b border-[var(--borda)] px-5 py-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
              Histórico de status
            </h3>
          </div>
          <ul className="divide-y divide-[var(--borda)]">
            {historico.map((h) => (
              <li key={h.id} className="px-5 py-3 text-sm">
                <p className="font-medium text-[var(--texto)]">
                  {h.statusNovoId?.nome ?? '—'}
                </p>
                <p className="text-xs text-[var(--texto-muted)]">
                  {new Date(h.alteradoEm).toLocaleString('pt-BR')}
                </p>
                {h.observacoes && (
                  <p className="mt-1 text-xs text-[var(--texto-secundario)]">{h.observacoes}</p>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {urlEtiqueta && (
        <p className="rounded-lg border border-sucesso/30 bg-sucesso/10 px-3 py-2 text-sm text-sucesso">
          Etiqueta emitida.{' '}
          <a href={urlEtiqueta} target="_blank" rel="noreferrer" className="underline">
            Abrir PDF
          </a>
        </p>
      )}

      <ModalConfirmacao
        aberto={modalConsignar}
        titulo="Consignar este orçamento?"
        mensagem={
          'As peças serão baixadas do estoque e o pedido passará a tipo consignação (status finalizado).\n\n' +
          'Você poderá reverter depois (enquanto não houver recebimentos/títulos na consignação), voltando a orçamento em aberto.'
        }
        rotuloConfirmar={consignar.isPending ? 'Consignando...' : 'Consignar'}
        onConfirmar={() => consignar.mutate()}
        onCancelar={() => setModalConsignar(false)}
      />

      <Modal
        aberto={modalStatus}
        onFechar={() => {
          setModalStatus(false)
          setErro('')
        }}
        titulo="Alterar status do pedido"
        largura="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--texto-muted)]">
            Status atual:{' '}
            <span className="font-medium text-[var(--texto)]">{p.PedidoVendaStatus?.nome}</span>
          </p>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--texto-secundario)]">Novo status</span>
            <select
              value={novoStatusId || p.statusPedidoVendaId}
              onChange={(e) => setNovoStatusId(e.target.value)}
              className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
            >
              {statusLista.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </select>
          </label>
          <Input
            rotulo="Observações (opcional)"
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
          />
          {erro && <p className="text-sm text-erro">{erro}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Botao type="button" variante="fantasma" onClick={() => setModalStatus(false)}>
              Cancelar
            </Botao>
            <Botao
              type="button"
              onClick={() => alterarStatus.mutate()}
              disabled={alterarStatus.isPending}
            >
              {alterarStatus.isPending ? 'Salvando...' : 'Confirmar'}
            </Botao>
          </div>
        </div>
      </Modal>

      <ModalPagamentoPedido
        aberto={modalPagamento}
        pedidoId={p.id}
        numeroSequencial={p.numeroSequencial}
        precoTotal={Number(p.precoTotal)}
        valorFrete={valorFrete}
        onFechar={() => setModalPagamento(false)}
      />

      <ModalEditarItemPedido
        aberto={Boolean(itemEditarSimples)}
        pedidoId={p.id}
        item={itemEditarSimples}
        onFechar={() => setItemEditarSimples(null)}
      />

      <ModalCalculadora
        aberto={calc.aberto}
        onFechar={() => setCalc((c) => ({ ...c, aberto: false, item: null }))}
        onSalvo={() => {
          qc.invalidateQueries({ queryKey: ['pedido', id] })
          qc.invalidateQueries({ queryKey: ['pedidos'] })
        }}
        pedidoId={p.id}
        tipoItem={calc.tipo}
        itemEdicao={calc.item}
        modeloIdInicial={calc.item?.modeloId ?? null}
      />
    </div>
  )
}
