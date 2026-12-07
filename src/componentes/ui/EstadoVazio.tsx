import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'

interface Props {
  icone?: LucideIcon
  titulo: string
  descricao?: string
  acao?: ReactNode
  compacto?: boolean
  className?: string
}

export function EstadoVazio({
  icone: Icone = Inbox,
  titulo,
  descricao,
  acao,
  compacto = false,
  className = '',
}: Props) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-[var(--borda)] bg-[var(--superficie)] text-center ${
        compacto ? 'px-4 py-6' : 'px-6 py-12'
      } ${className}`}
    >
      <div
        className={`mb-3 flex items-center justify-center rounded-full bg-[var(--superficie-elevada)] text-[var(--texto-muted)] ${
          compacto ? 'h-10 w-10' : 'h-14 w-14'
        }`}
      >
        <Icone className={compacto ? 'h-5 w-5' : 'h-7 w-7'} aria-hidden />
      </div>
      <p className={`font-medium text-[var(--texto)] ${compacto ? 'text-sm' : 'text-base'}`}>{titulo}</p>
      {descricao ? (
        <p className={`mt-1 max-w-sm text-[var(--texto-muted)] ${compacto ? 'text-xs' : 'text-sm'}`}>
          {descricao}
        </p>
      ) : null}
      {acao ? <div className="mt-4">{acao}</div> : null}
    </div>
  )
}
