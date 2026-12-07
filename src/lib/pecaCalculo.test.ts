import { describe, expect, it } from 'vitest'
import type { ConfigOperacional } from './calculadora'
import { impressoraCombinaConfig } from './pecaCalculo'
import type { ImpressoraConfiguracao } from '@/tipos/database'

const config: ConfigOperacional = {
  consumoKwh: 0.15,
  precoKwh: 0.85,
  valorMaquina: 3500,
  vidaUtilHoras: 5000,
  margemMultiplicador: 2.5,
  taxaFalha: 0.15,
  taxaMarketplace: 0,
}

function impressora(parcial: Partial<ImpressoraConfiguracao>): ImpressoraConfiguracao {
  return parcial as ImpressoraConfiguracao
}

describe('impressoraCombinaConfig', () => {
  it('reconhece a impressora cujo snapshot bate com a config do item', () => {
    expect(impressoraCombinaConfig(impressora(config), config)).toBe(true)
  })

  it('tolera diferença de arredondamento e recusa outro perfil', () => {
    expect(
      impressoraCombinaConfig(impressora({ ...config, consumoKwh: config.consumoKwh + 0.00001 }), config),
    ).toBe(true)
    expect(impressoraCombinaConfig(impressora({ ...config, taxaFalha: 0.2 }), config)).toBe(false)
  })
})
