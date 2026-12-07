import { CabecalhoSite } from '@/componentes/CabecalhoSite'
import { parseConteudoMarca } from '@/funcionalidades/landing/conteudoMarca'
import { metadataPagina } from '@/lib/seo'
import { buscarDadosLanding } from '@/server/services/landing'

export const metadata = metadataPagina({
  titulo: 'Minha conta',
  descricao: 'Acesse sua conta InGift para acompanhar pedidos de impressão 3D e dados de entrega.',
})

export default async function ContaLayout({ children }: { children: React.ReactNode }) {
  let marca = parseConteudoMarca(undefined)
  try {
    const dados = await buscarDadosLanding()
    marca = parseConteudoMarca(dados.secoes.find((s) => s.slug === 'marca')?.conteudo)
  } catch {
    // fallback
  }

  return (
    <div className="flex min-h-screen flex-col">
      <CabecalhoSite marca={marca} variante="loja" />
      <main className="flex-1">{children}</main>
    </div>
  )
}
