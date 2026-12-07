import { CabecalhoSite } from '@/componentes/CabecalhoSite'
import { buscarDadosLanding } from '@/server/services/landing'
import { parseConteudoMarca } from '@/funcionalidades/landing/conteudoMarca'

export default async function LojaLayout({ children }: { children: React.ReactNode }) {
  let marca = parseConteudoMarca(undefined)
  try {
    const dados = await buscarDadosLanding()
    marca = parseConteudoMarca(dados.secoes.find((s) => s.slug === 'marca')?.conteudo)
  } catch {
    // fallback MARCA_PADRAO
  }

  return (
    <div className="flex min-h-screen flex-col">
      <CabecalhoSite marca={marca} variante="loja" />
      <main className="flex-1">{children}</main>
    </div>
  )
}
