import { metadataPagina } from '@/lib/seo'

export const metadata = metadataPagina({
  titulo: 'Entrar na conta',
  descricao: 'Faça login na InGift para comprar peças de impressão 3D e acompanhar seus pedidos.',
  path: '/conta/login',
})

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children
}
