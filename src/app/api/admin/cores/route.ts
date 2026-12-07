import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { excluirCor, listarCores, salvarCor } from '@/server/services/cores'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarCores(true))
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    const id = await salvarCor(null, body)
    return ok(id)
  } catch (e) {
    return tratarErro(e)
  }
}
