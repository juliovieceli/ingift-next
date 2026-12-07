'use client'

import { Botao } from '@/componentes/ui/Botao'
import { Modal } from '@/componentes/ui/Modal'

interface Props {
  aberto: boolean
  titulo: string
  mensagem: string
  rotuloConfirmar?: string
  rotuloCancelar?: string
  destrutivo?: boolean
  onConfirmar: () => void
  onCancelar: () => void
}

export function ModalConfirmacao({
  aberto,
  titulo,
  mensagem,
  rotuloConfirmar = 'Confirmar',
  rotuloCancelar = 'Cancelar',
  destrutivo = false,
  onConfirmar,
  onCancelar,
}: Props) {
  return (
    <Modal aberto={aberto} onFechar={onCancelar} titulo={titulo} largura="md">
      <div className="space-y-5">
        <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--texto-secundario)]">
          {mensagem}
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Botao type="button" variante="fantasma" onClick={onCancelar}>
            {rotuloCancelar}
          </Botao>
          <Botao
            type="button"
            variante={destrutivo ? 'fantasma' : 'primario'}
            className={destrutivo ? 'border-erro/40 text-erro hover:bg-erro/10' : ''}
            onClick={onConfirmar}
          >
            {rotuloConfirmar}
          </Botao>
        </div>
      </div>
    </Modal>
  )
}
