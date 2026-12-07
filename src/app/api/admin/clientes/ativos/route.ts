import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarClientesAtivos } from '@/server/services/cliente'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarClientesAtivos())
  } catch (e) {
    return tratarErro(e)
  }
}
