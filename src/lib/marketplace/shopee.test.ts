import { describe, expect, it } from 'vitest'
import {
  calcularTaxasShopee,
  faixaComissaoShopee,
  liquidoShopee,
} from './shopee'

describe('faixaComissaoShopee', () => {
  it('usa 20% + R$ 4 até R$ 79,99 e 14% + fixa a partir de R$ 80', () => {
    expect(faixaComissaoShopee(79.99)?.percentual).toBe(0.2)
    expect(faixaComissaoShopee(79.99)?.taxaFixa).toBe(4)
    expect(faixaComissaoShopee(80)?.percentual).toBe(0.14)
    expect(faixaComissaoShopee(80)?.taxaFixa).toBe(16)
    expect(faixaComissaoShopee(500)?.subsidioPix).toBe(0.08)
  })

  it('rejeita preço inválido', () => {
    expect(faixaComissaoShopee(-1)).toBeNull()
    expect(faixaComissaoShopee(Number.NaN)).toBeNull()
  })
})

describe('liquidoShopee', () => {
  it('desconta comissão de cartão na faixa baixa', () => {
    // 50 * 20% + 4 = 14; líquido 36
    expect(liquidoShopee(50)).toBe(36)
  })

  it('aplica subsídio de Pix só na comissão exibida, sem mudar o líquido', () => {
    expect(liquidoShopee(80)).toBe(52.8)
  })
})

describe('calcularTaxasShopee', () => {
  it('acha o anúncio mais barato que devolve o líquido desejado', () => {
    const r = calcularTaxasShopee(36)
    expect(r.precoAnuncio).toBe(50)
    expect(r.cartaoBoleto.comissao).toBe(14)
    expect(r.cartaoBoleto.liquido).toBe(36)
    expect(r.pix.subsidio).toBe(0)
    expect(r.pix.liquido).toBe(36)
  })

  it('separa nota e comissão de Pix na faixa com subsídio', () => {
    // Líquido 66 não cabe na faixa de 20% (teto ~59,99); o anúncio cai em 14% + R$ 16.
    const r = calcularTaxasShopee(66)
    expect(r.precoAnuncio).toBe(95.35)
    expect(r.faixa.subsidioPix).toBe(0.05)
    expect(r.pix.subsidio).toBe(4.77)
    expect(r.pix.comissao).toBe(24.58)
    expect(r.pix.valorNota).toBe(90.58)
    expect(r.pix.liquido).toBe(r.cartaoBoleto.liquido)
  })

  it('recusa líquido negativo', () => {
    expect(() => calcularTaxasShopee(-5)).toThrow(/inválido/)
  })
})
