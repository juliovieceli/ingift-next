import { describe, expect, it } from 'vitest'
import { saldoAReceber, totalRecebido, valorConsignado } from './consignacao'

describe('saldos de consignação', () => {
  it('soma peças e recebimentos e devolve o que ainda falta', () => {
    const c = {
      ConsignacaoItem: [{ valorTotal: 40 }, { valorTotal: 15.5 }],
      ConsignacaoRecebimento: [{ valor: 10 }, { valor: 5 }],
    }
    expect(valorConsignado(c)).toBe(55.5)
    expect(totalRecebido(c)).toBe(15)
    expect(saldoAReceber(c)).toBe(40.5)
  })

  it('trata listas ausentes como zero', () => {
    expect(valorConsignado({})).toBe(0)
    expect(totalRecebido({})).toBe(0)
    expect(saldoAReceber({})).toBe(0)
  })

  it('permite saldo negativo quando o recebido passa do consignado', () => {
    expect(
      saldoAReceber({
        ConsignacaoItem: [{ valorTotal: 20 }],
        ConsignacaoRecebimento: [{ valor: 25 }],
      }),
    ).toBe(-5)
  })
})
