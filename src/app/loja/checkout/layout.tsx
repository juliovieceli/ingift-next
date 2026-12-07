import { metadataPagina } from '@/lib/seo'

export const metadata = metadataPagina({
  titulo: 'Checkout',
  descricao: 'Finalize a compra de peças de impressão 3D na InGift com entrega e nota fiscal.',
  path: '/loja/checkout',
  indexar: false,
})

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return children
}
