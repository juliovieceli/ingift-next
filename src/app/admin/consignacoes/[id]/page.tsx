import { PaginaDetalheConsignacao } from '@/funcionalidades/admin/PaginaDetalheConsignacao'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <PaginaDetalheConsignacao id={id} />
}
