import { describe, expect, it } from 'vitest'
import { calcularPacoteFixo } from './pacote-fixo'

const caixa = {
  comprimentoCm: 25,
  larguraCm: 19,
  alturaCm: 5,
  pesoMinimoG: 300,
}

describe('calcularPacoteFixo', () => {
  it('mantém as medidas da caixa e usa o maior peso entre a soma e o mínimo', () => {
    const pacote = calcularPacoteFixo(
      [
        { pesoG: 80, quantidade: 2 },
        { pesoG: 50, quantidade: 1 },
      ],
      caixa,
    )
    expect(pacote).toEqual({
      comprimentoCm: 25,
      larguraCm: 19,
      alturaCm: 5,
      pesoG: 300,
    })
  })

  it('usa o peso somado quando passa do mínimo', () => {
    const pacote = calcularPacoteFixo([{ pesoG: 200, quantidade: 2 }], caixa)
    expect(pacote.pesoG).toBe(400)
  })

  it('carrinho vazio fica no peso mínimo', () => {
    expect(calcularPacoteFixo([], caixa).pesoG).toBe(300)
  })
})
