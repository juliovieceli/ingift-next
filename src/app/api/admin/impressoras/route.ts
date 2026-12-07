import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { criarImpressora, listarImpressoras } from '@/server/services/impressora'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarImpressoras())
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    await criarImpressora(body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
