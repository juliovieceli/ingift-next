import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  className?: string
}

export function PainelFiltros({ children, className = '' }: Props) {
  return (
    <div
      className={`mt-4 rounded-xl border border-[var(--borda)] bg-[var(--superficie)] p-3 ${className}`}
    >
      {children}
    </div>
  )
}
