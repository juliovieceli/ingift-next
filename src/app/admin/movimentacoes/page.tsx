import { Suspense } from 'react'
import { PaginaMovimentacoes } from '@/funcionalidades/admin/PaginaMovimentacoes'

export default function Page() {
  return (
    <Suspense fallback={<p className="text-[var(--texto-muted)]">Carregando...</p>}>
      <PaginaMovimentacoes />
    </Suspense>
  )
}
