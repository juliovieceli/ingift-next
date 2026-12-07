import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarSecoes } from '@/server/services/cms'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarSecoes())
  } catch (e) {
    return tratarErro(e)
  }
}
