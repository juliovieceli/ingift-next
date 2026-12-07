import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarModelos, salvarModelo } from '@/server/services/modeloPeca'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarModelos())
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    return ok(await salvarModelo(body))
  } catch (e) {
    return tratarErro(e)
  }
}
