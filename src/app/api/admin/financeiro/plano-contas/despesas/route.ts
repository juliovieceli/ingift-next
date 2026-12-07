import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarPlanoContasDespesas } from '@/server/services/financeiro'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarPlanoContasDespesas())
  } catch (e) {
    return tratarErro(e)
  }
}
