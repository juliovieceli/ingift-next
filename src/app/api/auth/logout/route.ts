import { ok, tratarErro } from '@/server/api-response'

export async function POST() {
  try {
    const { createClient } = await import('@/server/supabase/server')
    const supabase = await createClient()
    await supabase.auth.signOut()
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
