import { ok, tratarErro } from '@/server/api-response'
import { ErroAuth } from '@/server/auth'
import { reenviarConfirmacao } from '@/server/services/confirmacaoEmail'

export async function POST(request: Request) {
  try {
    const { email } = (await request.json()) as { email?: string }
    if (!email?.trim()) throw new ErroAuth('E-mail obrigatório', 400)
    await reenviarConfirmacao(email)
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
