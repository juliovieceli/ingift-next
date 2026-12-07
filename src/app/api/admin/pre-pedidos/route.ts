import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarPrePedidos, aceitarPrePedido, recusarPrePedido } from '@/server/services/marketplace'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarPrePedidos())
  } catch (e) {
    return tratarErro(e)
  }
}
