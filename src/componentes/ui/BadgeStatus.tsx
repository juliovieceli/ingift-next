import type { ReactNode } from 'react'

type Variante = 'sucesso' | 'alerta' | 'erro' | 'secundario' | 'muted'

interface Props {
  rotulo: ReactNode
  cor?: string
  variante?: Variante
  tamanho?: 'sm' | 'md'
  className?: string
}

const variantes: Record<Variante, string> = {
  sucesso: 'bg-sucesso/15 text-sucesso',
  alerta: 'bg-alerta/15 text-alerta',
  erro: 'bg-erro/15 text-erro',
  secundario: 'bg-secondary-500/15 text-secondary-600 dark:text-secondary-400',
  muted: 'bg-[var(--superficie-elevada)] text-[var(--texto-muted)]',
}

export function BadgeStatus({
  rotulo,
  cor,
  variante = 'muted',
  tamanho = 'sm',
  className = '',
}: Props) {
  const pad = tamanho === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'
  if (cor) {
    return (
      <span
        className={`inline-flex shrink-0 rounded-full font-medium ${pad} ${className}`}
        style={{ backgroundColor: `${cor}22`, color: cor }}
      >
        {rotulo}
      </span>
    )
  }
  return (
    <span className={`inline-flex shrink-0 rounded-full font-medium ${pad} ${variantes[variante]} ${className}`}>
      {rotulo}
    </span>
  )
}
