'use client'

import { useState } from 'react'
import { useAoMudar } from '@/hooks/useAoMudar'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Botao } from '@/componentes/ui/Botao'
import { Checkbox } from '@/componentes/ui/Checkbox'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import { RodapeModal } from '@/componentes/ui/RodapeModal'
import { configuracoesApi } from '@/lib/api'
import { formatarMoeda } from '@/lib/calculadora'
import type { TaxaGatewayPagamento } from '@/tipos/database'

interface Props {
  aberto: boolean
  taxa: TaxaGatewayPagamento | null
  onFechar: () => void
  onSalvo: () => void
}

export function ModalTaxaGateway({ aberto, taxa, onFechar, onSalvo }: Props) {
  const qc = useQueryClient()
  const [percentualPct, setPercentualPct] = useState('0')
  const [taxaFixa, setTaxaFixa] = useState('0')
  const [padraoPresencial, setPadraoPresencial] = useState(false)
  const [ativo, setAtivo] = useState(true)
  const [erro, setErro] = useState('')

  useAoMudar([taxa, aberto], () => {
    if (!taxa) return
    setPercentualPct(String(Number(taxa.percentual) * 100))
    setTaxaFixa(String(Number(taxa.taxaFixa)))
    setPadraoPresencial(Boolean(taxa.padraoPresencial))
    setAtivo(Boolean(taxa.ativo))
    setErro('')
  })

  const salvar = useMutation({
    mutationFn: async () => {
      if (!taxa) throw new Error('Taxa não selecionada')
      const percentual = Number(percentualPct) / 100
      if (!Number.isFinite(percentual) || percentual < 0 || percentual >= 0.95) {
        throw new Error('Percentual inválido (0 a 94,999%)')
      }
      const fixa = Number(taxaFixa)
      if (!Number.isFinite(fixa) || fixa < 0) throw new Error('Taxa fixa inválida')
      await configuracoesApi.atualizarTaxaGateway(taxa.id, {
        percentual,
        taxaFixa: fixa,
        padraoPresencial,
        ativo,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['taxas-gateway'] })
      onSalvo()
      onFechar()
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  })

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo={taxa ? `Editar: ${taxa.nome}` : 'Taxa gateway'} largura="md">
      {!taxa ? (
        <p className="text-sm text-[var(--texto-muted)]">Nenhuma taxa selecionada.</p>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            salvar.mutate()
          }}
        >
          <p className="text-sm text-[var(--texto-secundario)]">
            {taxa.provedor} · {taxa.metodo}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              rotulo="Percentual (%)"
              type="number"
              step="0.01"
              min={0}
              value={percentualPct}
              onChange={(e) => setPercentualPct(e.target.value)}
            />
            <Input
              rotulo="Taxa fixa (R$)"
              type="number"
              step="0.01"
              min={0}
              value={taxaFixa}
              onChange={(e) => setTaxaFixa(e.target.value)}
            />
          </div>
          <p className="text-xs text-[var(--texto-muted)]">
            Ex.: {Number(percentualPct) || 0}% + {formatarMoeda(Number(taxaFixa) || 0)}
          </p>
          <Checkbox rotulo="Padrão presencial" checked={padraoPresencial} onChange={setPadraoPresencial} />
          <Checkbox rotulo="Ativo" checked={ativo} onChange={setAtivo} />
          <RodapeModal
            onCancelar={onFechar}
            confirmando={salvar.isPending}
            erro={erro || null}
            rotuloConfirmar={salvar.isPending ? 'Salvando...' : 'Salvar'}
          />
        </form>
      )}
    </Modal>
  )
}
