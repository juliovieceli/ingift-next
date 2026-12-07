import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarPortfolioItemGrupos } from '@/server/services/cms'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarPortfolioItemGrupos())
  } catch (e) {
    return tratarErro(e)
  }
}
