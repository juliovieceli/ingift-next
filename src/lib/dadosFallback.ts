import type { DadosLanding } from '@/server/services/landing'

export function dadosFallbackLanding(): DadosLanding {
  return {
    secoes: [
      {
        slug: 'hero',
        titulo: 'Hero',
        ordem: 1,
        conteudo: {
          titulo: 'Impressão 3D com qualidade InGift',
          subtitulo: 'Peças personalizadas, protótipos e produtos exclusivos.',
          cta: 'Fale conosco',
          ctaSecundario: 'Ver loja',
        },
      },
      {
        slug: 'marca',
        titulo: 'Marca',
        ordem: 0,
        conteudo: { nomeMarca: 'InGift', exibirLogoHero: true },
      },
      {
        slug: 'servicos',
        titulo: 'Serviços de impressão 3D',
        ordem: 2,
        conteudo: {
          itens: [
            { titulo: 'Prototipagem', descricao: 'Validação rápida de ideias.' },
            { titulo: 'Peças sob medida', descricao: 'Produção personalizada.' },
            { titulo: 'Brindes', descricao: 'Lotes para eventos e empresas.' },
          ],
        },
      },
      {
        slug: 'portfolio',
        titulo: 'Destaques',
        ordem: 3,
        conteudo: { subtitulo: 'Produtos em destaque na loja' },
      },
      {
        slug: 'sobre',
        titulo: 'Sobre a InGift',
        ordem: 4,
        conteudo: { texto: 'A InGift transforma ideias em objetos com impressão 3D de qualidade.' },
      },
      {
        slug: 'contato',
        titulo: 'Contato',
        ordem: 5,
        conteudo: { whatsapp: '5511999999999' },
      },
    ],
    destaques: [],
  }
}
