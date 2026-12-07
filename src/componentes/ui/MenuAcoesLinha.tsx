'use client'

import { useEffect, useRef, useState } from 'react'
import { MoreVertical } from 'lucide-react'

export type AcaoLinha = {
  rotulo: string
  onClick: () => void
  perigo?: boolean
  disabled?: boolean
}

export function MenuAcoesLinha({ acoes }: { acoes: AcaoLinha[] }) {
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fechar = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('mousedown', fechar)
    return () => document.removeEventListener('mousedown', fechar)
  }, [aberto])

  if (acoes.length === 0) return null

  return (
    <div ref={ref} className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[var(--texto)] hover:bg-[var(--superficie-elevada)] hover:text-[var(--primaria)]"
        aria-label="Ações"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {aberto && (
        <div className="absolute right-0 z-20 mt-1 min-w-[12rem] rounded-lg border border-[var(--borda)] bg-[var(--superficie)] py-1 shadow-lg">
          {acoes.map((a) => (
            <button
              key={a.rotulo}
              type="button"
              disabled={a.disabled}
              className={`block w-full px-3 py-2 text-left text-sm hover:bg-[var(--borda)]/40 disabled:opacity-50 ${
                a.perigo ? 'text-erro' : 'text-[var(--texto)]'
              }`}
              onClick={() => {
                setAberto(false)
                a.onClick()
              }}
            >
              {a.rotulo}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
