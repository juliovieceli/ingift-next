import { ok, tratarErro } from '@/server/api-response'
import { ErroAuth } from '@/server/auth'
import { confirmarEmailComToken } from '@/server/services/confirmacaoEmail'

export async function POST(request: Request) {
  try {
    const { token } = (await request.json()) as { token?: string }
    if (!token) throw new ErroAuth('Token obrigatório', 400)
    const result = await confirmarEmailComToken(token)
    return ok({ ok: true, email: result.email })
  } catch (e) {
    return tratarErro(e)
  }
}
