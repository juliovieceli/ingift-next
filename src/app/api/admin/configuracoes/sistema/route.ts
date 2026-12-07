import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { atualizarConfigSistema, obterConfigSistema } from '@/server/services/configuracao'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await obterConfigSistema())
  } catch (e) {
    return tratarErro(e)
  }
}

export async function PATCH(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    await atualizarConfigSistema(body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
