'use client'

import { useMemo, useState } from 'react'
import { useAoMudar } from '@/hooks/useAoMudar'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { configuracoesApi, financeiroApi, pedidosApi } from '@/lib/api'
import { formatarMoeda } from '@/lib/calculadora'
import {
  arredondarMoeda,
  calcularTaxasShopee,
  liquidoShopee,
  type ResultadoTaxasShopee,
} from '@/lib/marketplace/shopee'
import { Botao } from '@/componentes/ui/Botao'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import type { Database, FinanceiroContaCaixa, FinanceiroPlanoConta } from '@/tipos/database'

type ConfigSistema = Database['public']['Tables']['SistemaConfiguracao']['Row']
type Canal = 'presencial' | 'shopee'

interface Props {
  aberto: boolean
  pedidoId: string
  numeroSequencial: number
  precoTotal: number
  valorFrete?: number
  onFechar: () => void
}

function comissaoDoAnuncio(precoAnuncio: number): number {
  return arredondarMoeda(precoAnuncio - liquidoShopee(precoAnuncio))
}

export function ModalPagamentoPedido({
  aberto,
  pedidoId,
  numeroSequencial,
  precoTotal,
  valorFrete = 0,
  onFechar,
}: Props) {
  const qc = useQueryClient()
  const [canal, setCanal] = useState<Canal>('presencial')
  const [liquidoBase, setLiquidoBase] = useState(String(precoTotal))
  const [valorVenda, setValorVenda] = useState(String(precoTotal))
  const [valorTaxa, setValorTaxa] = useState('0')
  const [anuncioManual, setAnuncioManual] = useState(false)
  const [taxaManual, setTaxaManual] = useState(false)
  const [observacoes, setObservacoes] = useState('')
  const [erro, setErro] = useState('')
  const [erroShopee, setErroShopee] = useState('')

  const config = useQuery({
    queryKey: ['config-sistema'],
    enabled: aberto,
    queryFn: () => configuracoesApi.obterSistema() as Promise<ConfigSistema | null>,
  })

  const contas = useQuery({
    queryKey: ['contas-caixa'],
    enabled: aberto,
    queryFn: async () => {
      const data = await financeiroApi.listarContasCaixa()
      return (data as FinanceiroContaCaixa[]).filter((c) => c.ativo)
    },
  })

  const planos = useQuery({
    queryKey: ['plano-contas'],
    enabled: aberto,
    queryFn: async () => financeiroApi.listarPlanoContas() as Promise<FinanceiroPlanoConta[]>,
  })

  useAoMudar([aberto, precoTotal, pedidoId], () => {
    if (!aberto) return
    setCanal('presencial')
    setLiquidoBase(String(Number(precoTotal) || 0))
    setValorVenda(String(Number(precoTotal) || 0))
    setValorTaxa('0')
    setAnuncioManual(false)
    setTaxaManual(false)
    setObservacoes('')
    setErro('')
    setErroShopee('')
  })

  useAoMudar([aberto, canal, liquidoBase, precoTotal], () => {
    if (!aberto || canal !== 'presencial') return
    setValorTaxa('0')
    setAnuncioManual(false)
    setTaxaManual(false)
    setErroShopee('')
    setValorVenda(String(Number(liquidoBase) || Number(precoTotal) || 0))
  })

  useAoMudar([aberto, canal, liquidoBase, anuncioManual, taxaManual], () => {
    if (!aberto || canal !== 'shopee' || anuncioManual || taxaManual) return
    const liquido = Number(liquidoBase)
    try {
      const r = calcularTaxasShopee(liquido)
      setValorVenda(String(r.precoAnuncio))
      setValorTaxa(String(r.cartaoBoleto.comissao))
      setErroShopee('')
    } catch (e) {
      setErroShopee(e instanceof Error ? e.message : 'Não foi possível calcular a taxa Shopee')
    }
  })

  useAoMudar([aberto, canal, valorVenda, anuncioManual, taxaManual], () => {
    if (!aberto || canal !== 'shopee' || !anuncioManual || taxaManual) return
    const anuncio = Number(valorVenda)
    try {
      setValorTaxa(String(comissaoDoAnuncio(anuncio)))
      setErroShopee('')
    } catch (e) {
      setErroShopee(e instanceof Error ? e.message : 'Preço de anúncio inválido para as faixas Shopee')
    }
  })

  const sugestao: ResultadoTaxasShopee | null = useMemo(() => {
    if (canal !== 'shopee') return null
    try {
      if (anuncioManual) return null
      return calcularTaxasShopee(Number(liquidoBase))
    } catch {
      return null
    }
  }, [canal, liquidoBase, anuncioManual])

  const cfg = config.data
  const contaNome =
    contas.data?.find((c) => c.id === cfg?.pedidoFechamentoContaCaixaId)?.nome ?? null
  const planoRecNome =
    planos.data?.find((p) => p.id === cfg?.pedidoFechamentoPlanoReceitaId)?.nome ?? null
  const planoDespNome =
    planos.data?.find((p) => p.id === cfg?.pedidoFechamentoPlanoDespesaTaxaId)?.nome ?? null

  const configOk = Boolean(
    cfg?.pedidoFechamentoContaCaixaId && cfg?.pedidoFechamentoPlanoReceitaId
  )
  const configShopeeOk =
    canal === 'presencial' || Boolean(cfg?.pedidoFechamentoPlanoDespesaTaxaId)

  const vendaNum = Number(valorVenda) || 0
  const taxaNum = canal === 'shopee' ? Number(valorTaxa) || 0 : 0
  const liquidoEstimado = arredondarMoeda(vendaNum - taxaNum)

  const salvar = useMutation({
    mutationFn: async () => {
      if (!configOk || !configShopeeOk) {
        throw new Error('Configure o fechamento de pedido em Configurações do sistema')
      }
      if (!(vendaNum > 0)) throw new Error('Informe o valor da venda')
      if (canal === 'shopee' && (taxaNum < 0 || taxaNum > vendaNum)) {
        throw new Error('Valor da taxa inválido')
      }
      if (canal === 'shopee' && erroShopee) throw new Error(erroShopee)
      await pedidosApi.registrarPagamento(pedidoId, {
        canal,
        valorVenda: vendaNum,
        valorTaxa: taxaNum,
        observacoes: observacoes || undefined,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pedido', pedidoId] })
      qc.invalidateQueries({ queryKey: ['pedidos'] })
      qc.invalidateQueries({ queryKey: ['financeiro-titulos'] })
      qc.invalidateQueries({ queryKey: ['fluxo-caixa'] })
      setErro('')
      onFechar()
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao registrar pagamento'),
  })

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Registrar pagamento" largura="md">
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-sm text-[var(--texto-secundario)]">Como foi a venda?</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCanal('presencial')}
              className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                canal === 'presencial'
                  ? 'border-[var(--primaria)] bg-[var(--primaria)]/10 text-[var(--texto)]'
                  : 'border-[var(--borda)] text-[var(--texto-muted)] hover:bg-[var(--superficie-elevada)]'
              }`}
            >
              Presencial
            </button>
            <button
              type="button"
              onClick={() => {
                setAnuncioManual(false)
                setTaxaManual(false)
                setCanal('shopee')
              }}
              className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                canal === 'shopee'
                  ? 'border-[var(--primaria)] bg-[var(--primaria)]/10 text-[var(--texto)]'
                  : 'border-[var(--borda)] text-[var(--texto-muted)] hover:bg-[var(--superficie-elevada)]'
              }`}
            >
              Shopee
            </button>
          </div>
        </div>

        {canal === 'presencial' ? (
          <Input
            rotulo="Valor da venda (R$)"
            type="number"
            step="0.01"
            min="0"
            value={valorVenda}
            onChange={(e) => {
              setLiquidoBase(e.target.value)
              setValorVenda(e.target.value)
            }}
          />
        ) : (
          <div className="space-y-3 rounded-lg border border-[var(--borda)] bg-[var(--fundo)]/40 p-3">
            <p className="text-xs font-semibold text-[var(--texto-muted)]">Shopee (CNPJ)</p>
            <Input
              rotulo="Líquido desejado (R$)"
              type="number"
              step="0.01"
              min="0"
              value={liquidoBase}
              onChange={(e) => {
                setAnuncioManual(false)
                setTaxaManual(false)
                setLiquidoBase(e.target.value)
              }}
            />
            <Input
              rotulo="Valor da venda / anúncio (R$)"
              type="number"
              step="0.01"
              min="0"
              value={valorVenda}
              onChange={(e) => {
                setAnuncioManual(true)
                setTaxaManual(false)
                setValorVenda(e.target.value)
              }}
            />
            <Input
              rotulo="Comissão (R$)"
              type="number"
              step="0.01"
              min="0"
              value={valorTaxa}
              onChange={(e) => {
                setTaxaManual(true)
                setValorTaxa(e.target.value)
              }}
            />
            {sugestao && (
              <p className="text-xs text-[var(--texto-muted)]">
                Anúncio {formatarMoeda(sugestao.precoAnuncio)} · Comissão{' '}
                {formatarMoeda(sugestao.cartaoBoleto.comissao)} · Líquido{' '}
                {formatarMoeda(sugestao.cartaoBoleto.liquido)}
                {sugestao.faixa
                  ? ` · faixa ${(sugestao.faixa.percentual * 100).toFixed(0)}% + ${formatarMoeda(sugestao.faixa.taxaFixa)}`
                  : ''}
              </p>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-[var(--texto-muted)]">Líquido estimado</span>
              <span className="font-semibold tabular-nums text-sucesso">
                {formatarMoeda(liquidoEstimado)}
              </span>
            </div>
            {erroShopee && <p className="text-sm text-erro">{erroShopee}</p>}
          </div>
        )}

        <div className="rounded-lg bg-sucesso/10 px-4 py-3 text-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-sucesso/80">
            Pedido #{numeroSequencial}
          </p>
          <p className="mt-1 text-[var(--texto)]">
            Receita {formatarMoeda(vendaNum)}
            {canal === 'shopee' && taxaNum > 0 ? ` · Taxa ${formatarMoeda(taxaNum)}` : ''}
            {' — '}já baixadas
          </p>
          {valorFrete > 0 && (
            <p className="mt-1 text-sm text-[var(--texto-secundario)]">
              A pagar (frete): {formatarMoeda(valorFrete)}
            </p>
          )}
        </div>

        {(!configOk || !configShopeeOk) && (
          <p className="text-sm text-alerta">
            Configure conta caixa e planos de fechamento em{' '}
            <Link href="/admin/configuracoes" className="underline">
              Configurações
            </Link>
            .
          </p>
        )}

        {configOk && (
          <p className="text-xs text-[var(--texto-muted)]">
            Conta: {contaNome ?? '—'} · Receita: {planoRecNome ?? '—'}
            {canal === 'shopee' ? ` · Taxa: ${planoDespNome ?? '—'}` : ''}
          </p>
        )}

        <Input
          rotulo="Observações"
          value={observacoes}
          onChange={(e) => setObservacoes(e.target.value)}
          placeholder={`Pedido #${numeroSequencial}`}
        />

        {erro && <p className="text-sm text-erro">{erro}</p>}

        <div className="flex justify-end gap-2">
          <Botao type="button" variante="fantasma" onClick={onFechar}>
            Cancelar
          </Botao>
          <Botao
            type="button"
            disabled={salvar.isPending || !configOk || !configShopeeOk}
            onClick={() => salvar.mutate()}
          >
            {salvar.isPending ? 'Salvando…' : 'Confirmar'}
          </Botao>
        </div>
      </div>
    </Modal>
  )
}
