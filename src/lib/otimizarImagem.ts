import { criarImagem } from '@/lib/recorteImagem'

const DPI_MAX = 150
const PESO_ALVO_BYTES = 400 * 1024
const QUALIDADES = [0.82, 0.7, 0.55] as const

function canvasParaBlob(
  canvas: HTMLCanvasElement,
  tipo: string,
  qualidade: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Falha ao otimizar imagem'))),
      tipo,
      qualidade,
    )
  })
}

/** Lê densidade JFIF (DPI) de um JPEG, se presente. */
function dpiDeJpeg(buffer: ArrayBuffer): number | null {
  const bytes = new Uint8Array(buffer)
  if (bytes.length < 20 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null

  let i = 2
  while (i + 4 < bytes.length) {
    if (bytes[i] !== 0xff) break
    const marker = bytes[i + 1]
    const len = (bytes[i + 2] << 8) | bytes[i + 3]
    if (marker === 0xe0 && i + 18 < bytes.length) {
      // APP0 JFIF
      const unit = bytes[i + 11]
      const xDensity = (bytes[i + 12] << 8) | bytes[i + 13]
      if (unit === 1 && xDensity > 0) return xDensity
      if (unit === 2 && xDensity > 0) return Math.round(xDensity * 2.54)
      return null
    }
    if (len < 2) break
    i += 2 + len
    if (marker === 0xda) break
  }
  return null
}

/** Lê pHYs (pixels por metro) de PNG e converte para DPI. */
function dpiDePng(buffer: ArrayBuffer): number | null {
  const bytes = new Uint8Array(buffer)
  if (bytes.length < 16) return null
  const sig = [137, 80, 78, 71, 13, 10, 26, 10]
  for (let s = 0; s < 8; s++) {
    if (bytes[s] !== sig[s]) return null
  }

  let offset = 8
  while (offset + 12 <= bytes.length) {
    const len =
      (bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]
    const tipo = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7],
    )
    if (tipo === 'pHYs' && len >= 9 && offset + 8 + 9 <= bytes.length) {
      const o = offset + 8
      const ppmX =
        (bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]
      const unit = bytes[o + 8]
      if (unit === 1 && ppmX > 0) return Math.round(ppmX / 39.3701)
      return null
    }
    if (tipo === 'IEND') break
    offset += 12 + len
  }
  return null
}

async function dpiDoBlob(blob: Blob): Promise<number | null> {
  const buffer = await blob.arrayBuffer()
  if (blob.type === 'image/jpeg' || blob.type === 'image/jpg') return dpiDeJpeg(buffer)
  if (blob.type === 'image/png') return dpiDePng(buffer)
  return null
}

/**
 * Reduz peso da imagem: se DPI > 150, reescala pixels; depois WebP com escada de qualidade.
 * Canvas reencode remove EXIF/metadados pesados.
 */
export async function otimizarImagemParaUpload(
  blob: Blob,
  ladoMax?: number,
): Promise<Blob> {
  const url = URL.createObjectURL(blob)
  try {
    const img = await criarImagem(url)
    const dpi = await dpiDoBlob(blob)

    let escala = 1
    if (dpi != null && dpi > DPI_MAX) {
      escala = DPI_MAX / dpi
    }

    let w = Math.max(1, Math.round(img.naturalWidth * escala))
    let h = Math.max(1, Math.round(img.naturalHeight * escala))

    if (ladoMax && Math.max(w, h) > ladoMax) {
      const fator = ladoMax / Math.max(w, h)
      w = Math.max(1, Math.round(w * fator))
      h = Math.max(1, Math.round(h * fator))
    }

    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas não suportado')
    ctx.drawImage(img, 0, 0, w, h)

    let melhor: Blob | null = null
    for (const q of QUALIDADES) {
      const out = await canvasParaBlob(canvas, 'image/webp', q)
      melhor = out
      if (out.size <= PESO_ALVO_BYTES) break
    }
    if (!melhor) throw new Error('Falha ao otimizar imagem')
    return melhor
  } finally {
    URL.revokeObjectURL(url)
  }
}
