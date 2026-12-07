'use client'

import { useState } from 'react'
import { useAoMudar } from '@/hooks/useAoMudar'
import { useMutation } from '@tanstack/react-query'
import { impressorasApi } from '@/lib/api'
import { Botao } from '@/componentes/ui/Botao'
import { Checkbox } from '@/componentes/ui/Checkbox'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import { useConfirmacao } from '@/hooks/useConfirmacao'
import type { ImpressoraConfiguracao } from '@/tipos/database'

interface Props {
  aberto: boolean
  impressora: ImpressoraConfiguracao | null
  onFechar: () => void
  onSalvo: () => void
}

const padrao = {
  nome: 'Nova impressora',
  modelo: '',
  consumoKwh: 0.15,
  precoKwh: 0.85,
  valorMaquina: 3500,
  vidaUtilHoras: 5000,
  margemMultiplicador: 2.5,
  taxaFalha: 0.15,
  taxaMarketplace: 0,
  ativo: true,
}

export function ModalImpressora({ aberto, impressora, onFechar, onSalvo }: Props) {
  const [form, setForm] = useState(padrao)
  const [erro, setErro] = useState('')
  const { confirmar, Confirmacao } = useConfirmacao()

  useAoMudar([impressora, aberto], () => {
    if (impressora) {
      setForm({
        nome: impressora.nome,
        modelo: impressora.modelo ?? '',
        consumoKwh: Number(impressora.consumoKwh),
        precoKwh: Number(impressora.precoKwh),
        valorMaquina: Number(impressora.valorMaquina),
        vidaUtilHoras: Number(impressora.vidaUtilHoras),
        margemMultiplicador: Number(impressora.margemMultiplicador),
        taxaFalha: Number(impressora.taxaFalha),
        taxaMarketplace: Number(impressora.taxaMarketplace),
        ativo: impressora.ativo,
      })
    } else {
      setForm(padrao)
    }
    setErro('')
  })

  const num = (campo: keyof typeof padrao, v: string) =>
    setForm({ ...form, [campo]: +v })

  const salvar = useMutation({
    mutationFn: async () => {
      const payload = { ...form, modelo: form.modelo || null }
      if (impressora) {
        await impressorasApi.atualizar(impressora.id, payload)
      } else {
        await impressorasApi.criar(payload)
      }
    },
    onSuccess: () => { onSalvo(); onFechar() },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  })

  const excluir = useMutation({
    mutationFn: async () => {
      if (!impressora) throw new Error('Impressora inválida')
      if (!(await confirmar({
        titulo: 'Excluir impressora',
        mensagem: `Excluir impressora "${impressora.nome}"? Esta ação não pode ser desfeita.`,
        destrutivo: true,
        rotuloConfirmar: 'Excluir',
      }))) return
      await impressorasApi.excluir(impressora.id)
    },
    onSuccess: () => { onSalvo(); onFechar() },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao excluir'),
  })

  return (
    <>
      {Confirmacao}
    <Modal aberto={aberto} onFechar={onFechar} titulo={impressora ? 'Editar impressora' : 'Nova impressora'} largura="xl">
      <form onSubmit={(e) => { e.preventDefault(); salvar.mutate() }} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input rotulo="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
          <Input rotulo="Modelo" value={form.modelo} onChange={(e) => setForm({ ...form, modelo: e.target.value })} />
        </div>
        <Checkbox rotulo="Ativa" checked={form.ativo} onChange={(ativo) => setForm({ ...form, ativo })} />

        <p className="text-xs font-medium text-[var(--texto-muted)]">Máquina / Energia</p>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Input rotulo="Consumo (kWh)" type="number" step="0.01" value={form.consumoKwh} onChange={(e) => num('consumoKwh', e.target.value)} />
          <Input rotulo="Preço kWh (R$)" type="number" step="0.01" value={form.precoKwh} onChange={(e) => num('precoKwh', e.target.value)} />
          <Input rotulo="Valor máquina (R$)" type="number" value={form.valorMaquina} onChange={(e) => num('valorMaquina', e.target.value)} />
          <Input rotulo="Vida útil (h)" type="number" value={form.vidaUtilHoras} onChange={(e) => num('vidaUtilHoras', e.target.value)} />
        </div>

        <p className="text-xs font-medium text-[var(--texto-muted)]">Margens e taxas</p>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
          <Input rotulo="Margem (mult.)" type="number" step="0.1" value={form.margemMultiplicador} onChange={(e) => num('margemMultiplicador', e.target.value)} />
          <Input rotulo="Taxa falha" type="number" step="0.01" value={form.taxaFalha} onChange={(e) => num('taxaFalha', e.target.value)} />
          <Input rotulo="Taxa marketplace" type="number" step="0.01" value={form.taxaMarketplace} onChange={(e) => num('taxaMarketplace', e.target.value)} />
        </div>

        {erro && <p className="text-sm text-erro">{erro}</p>}
        <div className="flex items-center justify-between gap-2">
          {impressora ? (
            <button
              type="button"
              onClick={() => excluir.mutate()}
              disabled={excluir.isPending || salvar.isPending}
              className="text-sm text-erro hover:underline disabled:opacity-50"
            >
              {excluir.isPending ? 'Excluindo...' : 'Excluir impressora'}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Botao type="button" variante="fantasma" onClick={onFechar}>Cancelar</Botao>
            <Botao type="submit" disabled={salvar.isPending || excluir.isPending}>Salvar</Botao>
          </div>
        </div>
      </form>
    </Modal>
    </>
  )
}
