import type { ReactNode } from 'react'
import { Abas } from '@/componentes/ui/Abas'

interface Aba {
  id: string
  rotulo: string
}

interface Props {
  abas: Aba[]
  abaAtiva: string
  onMudarAba: (id: string) => void
  children: ReactNode
}

/** Wrapper fino para abas em modais (variante sublinhada). */
export function AbasModal({ abas, abaAtiva, onMudarAba, children }: Props) {
  return (
    <Abas abas={abas} abaAtiva={abaAtiva} onMudarAba={onMudarAba} variante="sublinhada">
      {children}
    </Abas>
  )
}
