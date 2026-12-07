import { describe, expect, it } from 'vitest'
import { urlLogin } from './urlLogin'

describe('urlLogin', () => {
  it('abre o modal de login na home', () => {
    expect(urlLogin()).toBe('/?login=1')
  })

  it('leva redirect e confirmação na query', () => {
    expect(urlLogin({ redirect: '/loja/checkout', confirmado: true })).toBe(
      '/?login=1&redirect=%2Floja%2Fcheckout&confirmado=1',
    )
  })
})
