import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarTaxasGateway } from '@/server/services/taxasGateway'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarTaxasGateway(true))
  } catch (e) {
    return tratarErro(e)
  }
}
