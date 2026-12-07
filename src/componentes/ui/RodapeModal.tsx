import type { ReactNode } from 'react'
import { Botao } from '@/componentes/ui/Botao'

interface Props {
  onCancelar: () => void
  onConfirmar?: () => void
  rotuloCancelar?: string
  rotuloConfirmar?: string
  tipoConfirmar?: 'button' | 'submit'
  confirmando?: boolean
  desabilitado?: boolean
  erro?: string | null
  esquerda?: ReactNode
  className?: string
}

export function RodapeModal({
  onCancelar,
  onConfirmar,
  rotuloCancelar = 'Cancelar',
  rotuloConfirmar = 'Salvar',
  tipoConfirmar = 'submit',
  confirmando = false,
  desabilitado = false,
  erro,
  esquerda,
  className = '',
}: Props) {
  const rotuloBotao = confirmando && rotuloConfirmar === 'Salvar' ? 'Salvando...' : rotuloConfirmar
  return (
    <div className={`space-y-2 ${className}`}>
      {erro ? <p className="text-sm text-erro">{erro}</p> : null}
      <div className="flex items-center justify-between gap-2">
        <div>{esquerda}</div>
        <div className="flex justify-end gap-2">
          <Botao type="button" variante="fantasma" onClick={onCancelar} disabled={confirmando}>
            {rotuloCancelar}
          </Botao>
          <Botao
            type={tipoConfirmar}
            onClick={tipoConfirmar === 'button' ? onConfirmar : undefined}
            disabled={desabilitado || confirmando}
          >
            {rotuloBotao}
          </Botao>
        </div>
      </div>
    </div>
  )
}
