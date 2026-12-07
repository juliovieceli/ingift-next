import { metadataPagina } from '@/lib/seo'

export const metadata = metadataPagina({
  titulo: 'Confirmação de e-mail',
  descricao: 'Confirme o e-mail da sua conta InGift.',
  path: '/conta/confirmar',
  indexar: false,
})

export default function ConfirmarLayout({ children }: { children: React.ReactNode }) {
  return children
}
