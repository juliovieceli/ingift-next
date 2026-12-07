import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarImpressorasAtivas } from '@/server/services/impressora'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarImpressorasAtivas())
  } catch (e) {
    return tratarErro(e)
  }
}
