import { Suspense } from 'react'
import PedidosContaPage from './PedidosContaClient'

export default function PedidosPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center">Carregando…</p>}>
      <PedidosContaPage />
    </Suspense>
  )
}
