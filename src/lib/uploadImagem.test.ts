import { describe, expect, it } from 'vitest'
import { TAMANHO_MAX_IMAGEM, validarArquivoImagem } from './uploadImagem'

function arquivo(type: string, size: number) {
  return { type, size } as File
}

describe('validarArquivoImagem', () => {
  it('aceita jpeg, png e webp dentro do limite', () => {
    expect(validarArquivoImagem(arquivo('image/jpeg', 1000))).toBeNull()
    expect(validarArquivoImagem(arquivo('image/png', TAMANHO_MAX_IMAGEM))).toBeNull()
    expect(validarArquivoImagem(arquivo('image/webp', 10))).toBeNull()
  })

  it('recusa formato e arquivo acima de 5 MB', () => {
    expect(validarArquivoImagem(arquivo('image/gif', 10))).toMatch(/JPEG, PNG ou WebP/)
    expect(validarArquivoImagem(arquivo('image/png', TAMANHO_MAX_IMAGEM + 1))).toMatch(/5 MB/)
  })
})
