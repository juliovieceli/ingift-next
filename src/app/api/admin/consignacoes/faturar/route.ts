import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { faturar } from '@/server/services/consignacao'

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    return ok(await faturar(body))
  } catch (e) {
    return tratarErro(e)
  }
}
