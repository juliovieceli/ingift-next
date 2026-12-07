import { describe, expect, it } from 'vitest'
import { corStatusTitulo, rotuloStatusTitulo, saldoPendente } from './financeiro'

describe('títulos financeiros', () => {
  it('calcula o saldo ainda em aberto', () => {
    expect(saldoPendente({ valor: 100, valorBaixado: 40 })).toBe(60)
    expect(saldoPendente({ valor: 80.5, valorBaixado: 0.5 })).toBe(80)
  })

  it('rotula e colore os status conhecidos e preserva um código desconhecido', () => {
    expect(rotuloStatusTitulo('pendente')).toBe('Pendente')
    expect(rotuloStatusTitulo('parcial')).toBe('Parcial')
    expect(rotuloStatusTitulo('quitado')).toBe('Quitado')
    expect(rotuloStatusTitulo('cancelado' as 'pendente')).toBe('cancelado')
    expect(corStatusTitulo('quitado')).toBe('var(--sucesso)')
    expect(corStatusTitulo('cancelado' as 'pendente')).toBe('var(--texto-muted)')
  })
})
