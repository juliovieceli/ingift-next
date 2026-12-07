import { Suspense } from 'react'
import { PaginaPedidos } from '@/funcionalidades/admin/PaginaPedidos'

export default function Page() {
  return (
    <Suspense fallback={<p className="text-[var(--texto-muted)]">Carregando...</p>}>
      <PaginaPedidos />
    </Suspense>
  )
}
