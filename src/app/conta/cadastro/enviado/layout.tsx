import { metadataPagina } from '@/lib/seo'

export const metadata = metadataPagina({
  titulo: 'Verifique seu e-mail',
  descricao: 'Confirme o e-mail da sua conta InGift para ativar compras na loja de impressão 3D.',
  path: '/conta/cadastro/enviado',
  indexar: false,
})

export default function CadastroEnviadoLayout({ children }: { children: React.ReactNode }) {
  return children
}
