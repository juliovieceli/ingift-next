import { ok, tratarErro } from '@/server/api-response'
import { ErroAuth } from '@/server/auth'

export async function POST(request: Request) {
  try {
    const { email, senha } = await request.json()
    const { createClient } = await import('@/server/supabase/server')
    const supabase = await createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (error) {
      const msg = error.message.toLowerCase()
      if (
        msg.includes('email not confirmed') ||
        msg.includes('email_not_confirmed') ||
        msg.includes('confirm')
      ) {
        throw new ErroAuth(
          'E-mail ainda não confirmado. Verifique sua caixa de entrada ou reenvie o link.',
          403
        )
      }
      throw new ErroAuth(error.message, 401)
    }
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
