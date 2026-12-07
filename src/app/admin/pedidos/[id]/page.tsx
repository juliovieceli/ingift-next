import { PaginaDetalhePedido } from '@/funcionalidades/admin/PaginaDetalhePedido'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <PaginaDetalhePedido id={id} />
}
