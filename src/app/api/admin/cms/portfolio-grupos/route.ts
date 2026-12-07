import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarPortfolioGrupos, salvarPortfolioGrupo } from '@/server/services/cms'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarPortfolioGrupos())
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    await salvarPortfolioGrupo(null, body)
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
