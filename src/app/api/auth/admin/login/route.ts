import { ok, tratarErro } from '@/server/api-response'

export async function POST(request: Request) {
  try {
    const { email, senha } = await request.json()
    const { createClient } = await import('@/server/supabase/server')
    const supabase = await createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (error) return tratarErro(new Error(error.message))
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: perfil } = await supabase.from('Perfil').select('*').eq('id', user.id).single()
      if (!perfil?.ativo || perfil.papel !== 'admin') {
        await supabase.auth.signOut()
        return tratarErro(new Error('Usuário sem permissão de admin'))
      }
    }
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
