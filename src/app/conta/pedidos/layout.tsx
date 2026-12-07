import { metadataPagina } from '@/lib/seo'

export const metadata = metadataPagina({
  titulo: 'Meus pedidos',
  descricao: 'Acompanhe seus pedidos de impressão 3D na InGift.',
  path: '/conta/pedidos',
  indexar: false,
})

export default function PedidosContaLayout({ children }: { children: React.ReactNode }) {
  return children
}
