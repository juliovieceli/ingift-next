import type { ReactNode } from 'react'

interface Props {
  mensagem?: string
  centralizado?: boolean
  className?: string
  children?: ReactNode
}

export function EstadoCarregando({
  mensagem = 'Carregando...',
  centralizado = false,
  className = '',
  children,
}: Props) {
  return (
    <p
      className={`text-sm text-[var(--texto-muted)] ${
        centralizado ? 'py-8 text-center' : ''
      } ${className}`}
    >
      {children ?? mensagem}
    </p>
  )
}
