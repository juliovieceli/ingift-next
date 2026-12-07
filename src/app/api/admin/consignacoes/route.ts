import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarConsignacoes } from '@/server/services/consignacao'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarConsignacoes())
  } catch (e) {
    return tratarErro(e)
  }
}
