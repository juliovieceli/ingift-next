const BUCKET = 'public-assets'

export type PastaStorageImagem = 'portfolio' | 'marca' | 'modelos'

export function urlPublicaStorage(caminho: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? ''
  return `${base.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}/${caminho}`
}

export function extrairCaminhoStorage(url: string): string | null {
  if (!url) return null
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? ''
  if (!base) return null
  const prefixo = `${base.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}/`
  if (!url.startsWith(prefixo)) return null
  return url.slice(prefixo.length)
}

export async function enviarImagemCms(
  pasta: PastaStorageImagem,
  arquivo: Blob,
  nome?: string,
): Promise<string> {
  const form = new FormData()
  form.append('pasta', pasta)
  form.append('arquivo', arquivo, nome ?? 'imagem.webp')
  const res = await fetch('/api/admin/cms/storage', { method: 'POST', body: form })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error ?? 'Falha no upload')
  return json.data.url as string
}

export async function removerImagemCms(urlOuCaminho: string): Promise<void> {
  const caminho = extrairCaminhoStorage(urlOuCaminho) ?? urlOuCaminho
  if (!caminho) return
  const res = await fetch('/api/admin/cms/storage', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ caminho }),
  })
  if (!res.ok) {
    const json = await res.json()
    throw new Error(json.error ?? 'Falha ao remover')
  }
}
