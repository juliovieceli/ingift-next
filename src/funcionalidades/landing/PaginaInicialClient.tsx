'use client'

import { parseConteudoHero } from './conteudoHero'
import { parseConteudoMarca } from './conteudoMarca'
import { parseConteudoServicos } from './conteudoServicos'
import { linkWhatsapp } from './contatoLanding'
import { SecaoHero } from './SecaoHero'
import { SecaoServicos } from './SecaoServicos'
import { SecaoDestaques } from './SecaoDestaques'
import { SecaoSobre } from './SecaoSobre'
import { SecaoContato } from './SecaoContato'
import type { DadosLanding } from '@/server/services/landing'

export function PaginaInicialClient({ dados }: { dados: DadosLanding }) {
  const secao = (slug: string) => dados.secoes.find((s) => s.slug === slug)
  const hero = parseConteudoHero(secao('hero')?.conteudo)
  const marca = parseConteudoMarca(secao('marca')?.conteudo)
  const servicosItens = parseConteudoServicos(secao('servicos')?.conteudo)
  const sobre = secao('sobre')?.conteudo as { texto?: string } | undefined
  const destaquesSecao = secao('portfolio')?.conteudo as { subtitulo?: string } | undefined
  const dadosContato = secao('contato')?.conteudo as {
    whatsapp?: string
    instagram?: string
    tiktok?: string
    youtube?: string
    shopee?: string
  } | undefined

  const whatsapp = linkWhatsapp(dadosContato?.whatsapp) ?? 'https://wa.me/5511999999999'
  const temRedes = Boolean(
    dadosContato?.instagram?.trim() ||
    dadosContato?.tiktok?.trim() ||
    dadosContato?.youtube?.trim() ||
    dadosContato?.shopee?.trim()
  )

  return (
    <>
      <SecaoHero hero={hero} marca={marca} whatsapp={whatsapp} />
      <SecaoServicos titulo={secao('servicos')?.titulo ?? 'Serviços'} itens={servicosItens} />
      <SecaoDestaques
        titulo={secao('portfolio')?.titulo ?? 'Destaques'}
        subtitulo={destaquesSecao?.subtitulo}
        itens={dados.destaques}
      />
      <SecaoSobre
        titulo={secao('sobre')?.titulo ?? 'Sobre a InGift'}
        texto={sobre?.texto ?? 'A InGift transforma ideias em objetos com impressão 3D de qualidade.'}
      />
      <SecaoContato whatsapp={whatsapp} contato={dadosContato} temRedes={temRedes} />
    </>
  )
}
