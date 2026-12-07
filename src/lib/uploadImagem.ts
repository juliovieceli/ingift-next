/** Constantes compartilhadas pelos campos de upload de imagem. */

export const TAMANHO_MAX_IMAGEM = 5 * 1024 * 1024
export const TIPOS_IMAGEM_ACEITOS = ['image/jpeg', 'image/png', 'image/webp'] as const
export const MAX_IMAGENS_CAMPO = 10

export type TipoImagemAceito = (typeof TIPOS_IMAGEM_ACEITOS)[number]

export function validarArquivoImagem(arquivo: File): string | null {
  if (!(TIPOS_IMAGEM_ACEITOS as readonly string[]).includes(arquivo.type)) {
    return 'Formato inválido. Use JPEG, PNG ou WebP.'
  }
  if (arquivo.size > TAMANHO_MAX_IMAGEM) {
    return 'Arquivo muito grande. Máximo 5 MB.'
  }
  return null
}
