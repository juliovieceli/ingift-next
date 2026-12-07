import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { obterFluxoCaixa } from '@/server/services/financeiro'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await obterFluxoCaixa())
  } catch (e) {
    return tratarErro(e)
  }
}
