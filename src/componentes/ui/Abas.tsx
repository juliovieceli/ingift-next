import type { ReactNode } from 'react'

export type AbaItem = {
  id: string
  rotulo: ReactNode
}

interface Props {
  abas: AbaItem[]
  abaAtiva: string
  onMudarAba: (id: string) => void
  variante?: 'sublinhada' | 'pills' | 'segmento'
  className?: string
  children?: ReactNode
}

export function Abas({
  abas,
  abaAtiva,
  onMudarAba,
  variante = 'sublinhada',
  className = '',
  children,
}: Props) {
  if (variante === 'segmento') {
    return (
      <div className={className}>
        <div className="inline-flex rounded-lg border border-[var(--borda)] p-1">
          {abas.map((aba) => (
            <button
              key={aba.id}
              type="button"
              onClick={() => onMudarAba(aba.id)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                abaAtiva === aba.id
                  ? 'bg-secondary-500/15 text-secondary-600 dark:text-secondary-400'
                  : 'text-[var(--texto-muted)] hover:text-[var(--texto)]'
              }`}
            >
              {aba.rotulo}
            </button>
          ))}
        </div>
        {children}
      </div>
    )
  }

  if (variante === 'pills') {
    return (
      <div className={className}>
        <div className="flex flex-wrap gap-2">
          {abas.map((aba) => (
            <button
              key={aba.id}
              type="button"
              onClick={() => onMudarAba(aba.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                abaAtiva === aba.id
                  ? 'bg-secondary-500/15 text-secondary-600 dark:text-secondary-400'
                  : 'border border-[var(--borda)] text-[var(--texto-muted)] hover:text-[var(--texto)]'
              }`}
            >
              {aba.rotulo}
            </button>
          ))}
        </div>
        {children}
      </div>
    )
  }

  return (
    <div className={className}>
      <div className="mb-4 flex gap-1 border-b border-[var(--borda)]">
        {abas.map((aba) => (
          <button
            key={aba.id}
            type="button"
            onClick={() => onMudarAba(aba.id)}
            className={`px-4 py-2 text-sm font-medium transition ${
              abaAtiva === aba.id
                ? 'border-b-2 border-secondary-500 text-secondary-600 dark:text-secondary-400'
                : 'text-[var(--texto-muted)] hover:text-[var(--texto)]'
            }`}
          >
            {aba.rotulo}
          </button>
        ))}
      </div>
      {children}
    </div>
  )
}
