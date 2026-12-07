import { metadataPagina } from '@/lib/seo'

export const metadata = metadataPagina({
  titulo: 'Carrinho',
  descricao: 'Revise as peças de impressão 3D selecionadas na loja InGift antes de finalizar a compra.',
  path: '/loja/carrinho',
  indexar: false,
})

export default function CarrinhoLayout({ children }: { children: React.ReactNode }) {
  return children
}
