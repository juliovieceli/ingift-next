'use client'

import { Modal } from '@/componentes/ui/Modal'
import { FormularioLogin } from '@/componentes/FormularioLogin'

type Props = {
  aberto: boolean
  onFechar: () => void
  redirect?: string | null
  confirmado?: boolean
  onSucesso?: () => void
}

export function ModalLogin({ aberto, onFechar, redirect, confirmado, onSucesso }: Props) {
  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Entrar na conta" largura="md">
      <FormularioLogin
        redirect={redirect}
        confirmado={confirmado}
        onSucesso={onSucesso}
        onFechar={onFechar}
      />
    </Modal>
  )
}
