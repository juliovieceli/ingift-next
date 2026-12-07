import { metadataPagina } from '@/lib/seo'

export const metadata = metadataPagina({
  titulo: 'Criar conta',
  descricao: 'Cadastre-se na InGift para comprar impressão 3D personalizada com nota fiscal e entrega.',
  path: '/conta/cadastro',
})

export default function CadastroLayout({ children }: { children: React.ReactNode }) {
  return children
}
