import type { ReactNode } from 'react'

interface Props {
  titulo: string
  descricao?: string
  acoes?: ReactNode
  className?: string
}

export function CabecalhoPagina({ titulo, descricao, acoes, className = '' }: Props) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div>
        <h2 className="text-2xl font-bold text-[var(--texto)]">{titulo}</h2>
        {descricao ? <p className="mt-1 text-sm text-[var(--texto-muted)]">{descricao}</p> : null}
      </div>
      {acoes ? <div className="flex flex-wrap items-center gap-2">{acoes}</div> : null}
    </div>
  )
}
