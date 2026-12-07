import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { createClient } from '@/server/supabase/server'

const BUCKET = 'public-assets'
const PASTAS = new Set(['portfolio', 'marca', 'modelos'])

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const supabase = await createClient()
    const form = await request.formData()
    const pasta = form.get('pasta') as string
    const arquivo = form.get('arquivo') as File
    if (!arquivo || !pasta || !PASTAS.has(pasta)) {
      return tratarErro(new Error('Dados inválidos'))
    }

    const ext = arquivo.type === 'image/webp' ? 'webp' : 'jpg'
    let caminho: string
    if (pasta === 'portfolio') {
      caminho = `cms/portfolio/${crypto.randomUUID()}.${ext}`
    } else if (pasta === 'modelos') {
      caminho = `cms/modelos/${crypto.randomUUID()}.${ext}`
    } else {
      caminho = `cms/marca/logo-${Date.now()}.${ext}`
    }

    const { error } = await supabase.storage.from(BUCKET).upload(caminho, arquivo, {
      contentType: arquivo.type,
      upsert: true,
    })
    if (error) throw error

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(caminho)
    return ok({ url: data.publicUrl })
  } catch (e) {
    return tratarErro(e)
  }
}

export async function DELETE(request: Request) {
  try {
    await exigirAdmin()
    const supabase = await createClient()
    const { caminho } = await request.json()
    const { error } = await supabase.storage.from(BUCKET).remove([caminho])
    if (error) throw error
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
