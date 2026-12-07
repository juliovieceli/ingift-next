import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarPortfolioItens, salvarPortfolioItem } from '@/server/services/cms'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarPortfolioItens())
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    const id = await salvarPortfolioItem(null, body)
    return ok(id)
  } catch (e) {
    return tratarErro(e)
  }
}
