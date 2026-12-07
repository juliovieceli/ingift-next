import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarTiposMovimentacao } from '@/server/services/estoque'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarTiposMovimentacao())
  } catch (e) {
    return tratarErro(e)
  }
}
