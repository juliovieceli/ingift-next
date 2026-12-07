import type { ItemCarrinhoFrete, PacoteCotacao } from '@/server/frete/types'

export function calcularPacoteFixo(
  itens: ItemCarrinhoFrete[],
  config: {
    comprimentoCm: number
    larguraCm: number
    alturaCm: number
    pesoMinimoG: number
  }
): PacoteCotacao {
  const pesoSomado = itens.reduce((acc, i) => acc + i.pesoG * i.quantidade, 0)
  return {
    comprimentoCm: config.comprimentoCm,
    larguraCm: config.larguraCm,
    alturaCm: config.alturaCm,
    pesoG: Math.max(config.pesoMinimoG, pesoSomado),
  }
}
