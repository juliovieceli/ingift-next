'use client'

import { useState } from 'react'
import { useAoMudar } from '@/hooks/useAoMudar'
import { useMutation, useQuery } from '@tanstack/react-query'
import { configuracoesApi, financeiroApi } from '@/lib/api'
import { Botao } from '@/componentes/ui/Botao'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import type { Database, FinanceiroContaCaixa, FinanceiroPlanoConta } from '@/tipos/database'

type ConfigSistema = Database['public']['Tables']['SistemaConfiguracao']['Row']

interface Props {
  aberto: boolean
  config: ConfigSistema | null
  onFechar: () => void
  onSalvo: () => void
}

const formVazio = {
  validadeOrcamentoDias: 15,
  templateMargemMultiplicador: 2.5,
  templateTaxaFalha: 0.15,
  templateTaxaMarketplace: 0,
  templateCustoEmbalagem: 0,
  templateCustoFrete: 0,
  templateCustoAcabamento: 0,
  templateOutrosFixos: 0,
  pedidoFechamentoContaCaixaId: '',
  pedidoFechamentoPlanoReceitaId: '',
  pedidoFechamentoPlanoDespesaTaxaId: '',
  cepOrigem: '',
  pacotePadraoComprimentoCm: 25,
  pacotePadraoLarguraCm: 19,
  pacotePadraoAlturaCm: 5,
  pacotePadraoPesoMinimoG: 300,
  freteRemetenteNome: '',
  freteRemetenteDocumento: '',
  freteRemetenteTelefone: '',
  freteRemetenteEmail: '',
  freteRemetenteLogradouro: '',
  freteRemetenteNumero: '',
  freteRemetenteComplemento: '',
  freteRemetenteBairro: '',
  freteRemetenteCidade: '',
  freteRemetenteUf: '',
}

function formDeConfig(config: ConfigSistema | null) {
  if (!config) return formVazio
  return {
    validadeOrcamentoDias: config.validadeOrcamentoDias,
    templateMargemMultiplicador: Number(config.templateMargemMultiplicador),
    templateTaxaFalha: Number(config.templateTaxaFalha),
    templateTaxaMarketplace: Number(config.templateTaxaMarketplace),
    templateCustoEmbalagem: Number(config.templateCustoEmbalagem),
    templateCustoFrete: Number(config.templateCustoFrete),
    templateCustoAcabamento: Number(config.templateCustoAcabamento),
    templateOutrosFixos: Number(config.templateOutrosFixos),
    pedidoFechamentoContaCaixaId: config.pedidoFechamentoContaCaixaId ?? '',
    pedidoFechamentoPlanoReceitaId: config.pedidoFechamentoPlanoReceitaId ?? '',
    pedidoFechamentoPlanoDespesaTaxaId: config.pedidoFechamentoPlanoDespesaTaxaId ?? '',
    cepOrigem: config.cepOrigem ?? '',
    pacotePadraoComprimentoCm: Number(config.pacotePadraoComprimentoCm ?? 25),
    pacotePadraoLarguraCm: Number(config.pacotePadraoLarguraCm ?? 19),
    pacotePadraoAlturaCm: Number(config.pacotePadraoAlturaCm ?? 5),
    pacotePadraoPesoMinimoG: Number(config.pacotePadraoPesoMinimoG ?? 300),
    freteRemetenteNome: config.freteRemetenteNome ?? '',
    freteRemetenteDocumento: config.freteRemetenteDocumento ?? '',
    freteRemetenteTelefone: config.freteRemetenteTelefone ?? '',
    freteRemetenteEmail: config.freteRemetenteEmail ?? '',
    freteRemetenteLogradouro: config.freteRemetenteLogradouro ?? '',
    freteRemetenteNumero: config.freteRemetenteNumero ?? '',
    freteRemetenteComplemento: config.freteRemetenteComplemento ?? '',
    freteRemetenteBairro: config.freteRemetenteBairro ?? '',
    freteRemetenteCidade: config.freteRemetenteCidade ?? '',
    freteRemetenteUf: config.freteRemetenteUf ?? '',
  }
}

export function ModalConfigSistema({ aberto, config, onFechar, onSalvo }: Props) {
  const [form, setForm] = useState(() => formDeConfig(config))
  const [erro, setErro] = useState('')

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

  const planosReceita = (planos.data ?? []).filter((p) => p.ativo && p.tipo === 'receita')
  const planosDespesa = (planos.data ?? []).filter((p) => p.ativo && p.tipo === 'despesa')

  useAoMudar([config, aberto], () => {
    if (config) setForm(formDeConfig(config))
    setErro('')
  })

  const num = (campo: keyof typeof form, v: string) => setForm({ ...form, [campo]: +v })

  const salvar = useMutation({
    mutationFn: async () => {
      await configuracoesApi.atualizarSistema({
        ...form,
        pedidoFechamentoContaCaixaId: form.pedidoFechamentoContaCaixaId || null,
        pedidoFechamentoPlanoReceitaId: form.pedidoFechamentoPlanoReceitaId || null,
        pedidoFechamentoPlanoDespesaTaxaId: form.pedidoFechamentoPlanoDespesaTaxaId || null,
        cepOrigem: form.cepOrigem.replace(/\D/g, '') || null,
        freteRemetenteNome: form.freteRemetenteNome || null,
        freteRemetenteDocumento: form.freteRemetenteDocumento || null,
        freteRemetenteTelefone: form.freteRemetenteTelefone || null,
        freteRemetenteEmail: form.freteRemetenteEmail || null,
        freteRemetenteLogradouro: form.freteRemetenteLogradouro || null,
        freteRemetenteNumero: form.freteRemetenteNumero || null,
        freteRemetenteComplemento: form.freteRemetenteComplemento || null,
        freteRemetenteBairro: form.freteRemetenteBairro || null,
        freteRemetenteCidade: form.freteRemetenteCidade || null,
        freteRemetenteUf: form.freteRemetenteUf.toUpperCase() || null,
      })
    },
    onSuccess: () => {
      onSalvo()
      onFechar()
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  })

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Editar configurações do sistema" largura="lg">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          salvar.mutate()
        }}
        className="max-h-[75vh] space-y-4 overflow-y-auto pr-1"
      >
        <Input
          rotulo="Validade orçamento (dias)"
          type="number"
          value={form.validadeOrcamentoDias}
          onChange={(e) => num('validadeOrcamentoDias', e.target.value)}
        />
        <p className="text-xs font-medium text-[var(--texto-muted)]">Templates padrão (calculadora)</p>
        <div className="grid grid-cols-2 gap-2">
          <Input
            rotulo="Margem"
            type="number"
            step="0.1"
            value={form.templateMargemMultiplicador}
            onChange={(e) => num('templateMargemMultiplicador', e.target.value)}
          />
          <Input
            rotulo="Taxa falha"
            type="number"
            step="0.01"
            value={form.templateTaxaFalha}
            onChange={(e) => num('templateTaxaFalha', e.target.value)}
          />
          <Input
            rotulo="Taxa marketplace"
            type="number"
            step="0.01"
            value={form.templateTaxaMarketplace}
            onChange={(e) => num('templateTaxaMarketplace', e.target.value)}
          />
        </div>

        <div className="space-y-2 border-t border-[var(--borda)] pt-3">
          <p className="text-xs font-medium text-[var(--texto-muted)]">
            Fechamento financeiro de pedido
          </p>
          <p className="text-xs text-[var(--texto-muted)]">
            Conta e planos usados ao converter pré-pedido da loja e ao registrar pagamento
            presencial/Shopee. Obrigatório para o fluxo loja.
          </p>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--texto-secundario)]">Conta caixa padrão</span>
            <select
              value={form.pedidoFechamentoContaCaixaId}
              onChange={(e) => setForm({ ...form, pedidoFechamentoContaCaixaId: e.target.value })}
              className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
            >
              <option value="">Selecione…</option>
              {(contas.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--texto-secundario)]">Plano de receita (venda)</span>
            <select
              value={form.pedidoFechamentoPlanoReceitaId}
              onChange={(e) => setForm({ ...form, pedidoFechamentoPlanoReceitaId: e.target.value })}
              className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
            >
              <option value="">Selecione…</option>
              {planosReceita.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} — {p.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--texto-secundario)]">Plano de despesa (taxa Shopee)</span>
            <select
              value={form.pedidoFechamentoPlanoDespesaTaxaId}
              onChange={(e) =>
                setForm({ ...form, pedidoFechamentoPlanoDespesaTaxaId: e.target.value })
              }
              className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
            >
              <option value="">Selecione…</option>
              {planosDespesa.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} — {p.nome}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="space-y-2 border-t border-[var(--borda)] pt-3">
          <p className="text-xs font-medium text-[var(--texto-muted)]">Frete / remetente (SuperFrete)</p>
          <p className="text-xs text-[var(--texto-muted)]">
            Usado na cotação da loja e na emissão real de etiqueta (sandbox ou produção).
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Input
              rotulo="CEP origem"
              value={form.cepOrigem}
              onChange={(e) => setForm({ ...form, cepOrigem: e.target.value })}
            />
            <Input
              rotulo="Nome remetente"
              value={form.freteRemetenteNome}
              onChange={(e) => setForm({ ...form, freteRemetenteNome: e.target.value })}
            />
            <Input
              rotulo="Documento remetente"
              value={form.freteRemetenteDocumento}
              onChange={(e) => setForm({ ...form, freteRemetenteDocumento: e.target.value })}
            />
            <Input
              rotulo="Telefone remetente"
              value={form.freteRemetenteTelefone}
              onChange={(e) => setForm({ ...form, freteRemetenteTelefone: e.target.value })}
            />
            <Input
              rotulo="E-mail remetente"
              value={form.freteRemetenteEmail}
              onChange={(e) => setForm({ ...form, freteRemetenteEmail: e.target.value })}
            />
            <div className="col-span-2">
              <Input
                rotulo="Logradouro"
                value={form.freteRemetenteLogradouro}
                onChange={(e) => setForm({ ...form, freteRemetenteLogradouro: e.target.value })}
              />
            </div>
            <Input
              rotulo="Número"
              value={form.freteRemetenteNumero}
              onChange={(e) => setForm({ ...form, freteRemetenteNumero: e.target.value })}
            />
            <Input
              rotulo="Complemento"
              value={form.freteRemetenteComplemento}
              onChange={(e) => setForm({ ...form, freteRemetenteComplemento: e.target.value })}
            />
            <Input
              rotulo="Bairro"
              value={form.freteRemetenteBairro}
              onChange={(e) => setForm({ ...form, freteRemetenteBairro: e.target.value })}
            />
            <Input
              rotulo="Cidade"
              value={form.freteRemetenteCidade}
              onChange={(e) => setForm({ ...form, freteRemetenteCidade: e.target.value })}
            />
            <Input
              rotulo="UF"
              value={form.freteRemetenteUf}
              onChange={(e) => setForm({ ...form, freteRemetenteUf: e.target.value })}
              maxLength={2}
            />
          </div>
          <p className="pt-1 text-xs font-medium text-[var(--texto-muted)]">Pacote padrão (cm / g)</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Input
              rotulo="Comp."
              type="number"
              value={form.pacotePadraoComprimentoCm}
              onChange={(e) => num('pacotePadraoComprimentoCm', e.target.value)}
            />
            <Input
              rotulo="Larg."
              type="number"
              value={form.pacotePadraoLarguraCm}
              onChange={(e) => num('pacotePadraoLarguraCm', e.target.value)}
            />
            <Input
              rotulo="Alt."
              type="number"
              value={form.pacotePadraoAlturaCm}
              onChange={(e) => num('pacotePadraoAlturaCm', e.target.value)}
            />
            <Input
              rotulo="Peso mín. (g)"
              type="number"
              value={form.pacotePadraoPesoMinimoG}
              onChange={(e) => num('pacotePadraoPesoMinimoG', e.target.value)}
            />
          </div>
        </div>

        {erro && <p className="text-sm text-erro">{erro}</p>}
        <div className="flex justify-end gap-2">
          <Botao type="button" variante="fantasma" onClick={onFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" disabled={salvar.isPending}>
            Salvar
          </Botao>
        </div>
      </form>
    </Modal>
  )
}
