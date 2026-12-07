'use client'

import { useCallback, useRef, useState } from 'react'
import { ModalConfirmacao } from '@/componentes/ui/ModalConfirmacao'

type Opcoes = {
  titulo: string
  mensagem: string
  destrutivo?: boolean
  rotuloConfirmar?: string
}

type Estado = Opcoes & {
  aberto: boolean
}

const inicial: Estado = { aberto: false, titulo: '', mensagem: '' }

export function useConfirmacao() {
  const [estado, setEstado] = useState<Estado>(inicial)
  const resolveRef = useRef<(ok: boolean) => void>(undefined)

  const fechar = useCallback((ok: boolean) => {
    resolveRef.current?.(ok)
    resolveRef.current = undefined
    setEstado(inicial)
  }, [])

  const confirmar = useCallback((opcoes: Opcoes) => {
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve
      setEstado({ ...opcoes, aberto: true })
    })
  }, [])

  const Confirmacao = (
    <ModalConfirmacao
      aberto={estado.aberto}
      titulo={estado.titulo}
      mensagem={estado.mensagem}
      destrutivo={estado.destrutivo}
      rotuloConfirmar={estado.rotuloConfirmar}
      onConfirmar={() => fechar(true)}
      onCancelar={() => fechar(false)}
    />
  )

  return { confirmar, Confirmacao }
}
