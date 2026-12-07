import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { criarMaterial, listarMateriais } from '@/server/services/estoque'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarMateriais(true))
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    await criarMaterial(body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
