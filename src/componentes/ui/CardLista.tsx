import type { ReactNode, KeyboardEvent } from 'react'

interface Props {
  titulo: ReactNode
  subtitulo?: ReactNode
  meta?: ReactNode
  badge?: ReactNode
  rodapeEsq?: ReactNode
  rodapeDir?: ReactNode
  onClick?: () => void
  acoes?: ReactNode
  className?: string
  children?: ReactNode
}

export function CardLista({
  titulo,
  subtitulo,
  meta,
  badge,
  rodapeEsq,
  rodapeDir,
  onClick,
  acoes,
  className = '',
  children,
}: Props) {
  const classes = `w-full rounded-xl border border-[var(--borda)] bg-[var(--superficie)] p-4 text-left transition hover:border-secondary-500/40 ${
    onClick ? 'cursor-pointer' : ''
  } ${className}`

  const corpo = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {meta ? <div className="text-xs text-[var(--texto-muted)]">{meta}</div> : null}
          <div className="font-semibold text-[var(--texto)]">{titulo}</div>
          {subtitulo ? <div className="mt-0.5 text-sm text-[var(--texto-secundario)]">{subtitulo}</div> : null}
        </div>
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </div>
      {children}
      {(rodapeEsq || rodapeDir) && (
        <div className="mt-3 flex items-end justify-between gap-2">
          <div className="text-sm text-[var(--texto-muted)]">{rodapeEsq}</div>
          <div className="text-base font-bold tabular-nums">{rodapeDir}</div>
        </div>
      )}
      {acoes ? <div className="mt-3 border-t border-[var(--borda)] pt-3">{acoes}</div> : null}
    </>
  )

  if (onClick) {
    const aoTeclar = (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onClick()
      }
    }
    return (
      <button type="button" onClick={onClick} onKeyDown={aoTeclar} className={classes}>
        {corpo}
      </button>
    )
  }

  return <div className={classes}>{corpo}</div>
}
