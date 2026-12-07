import { describe, expect, it } from 'vitest'
import { grossUpGateway } from './taxasGateway'

describe('grossUpGateway', () => {
  it('sem taxa devolve o líquido', () => {
    const r = grossUpGateway(100, { percentual: 0, taxaFixa: 0 })
    expect(r.precoComGateway).toBe(100)
    expect(r.taxaGatewayValor).toBe(0)
  })

  it('aplica percentual + taxa fixa', () => {
    // (100 + 0.39) / (1 - 0.0399) ≈ 104.557 → 104.56
    const r = grossUpGateway(100, { percentual: 0.0399, taxaFixa: 0.39 })
    expect(r.precoComGateway).toBeCloseTo(104.56, 2)
    expect(r.taxaGatewayValor).toBeCloseTo(r.precoComGateway - 100, 2)
  })

  it('só taxa fixa', () => {
    const r = grossUpGateway(50, { percentual: 0, taxaFixa: 2 })
    expect(r.precoComGateway).toBe(52)
    expect(r.taxaGatewayValor).toBe(2)
  })
})
