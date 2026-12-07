import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { registrarBaixa } from '@/server/services/financeiro'

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    return ok(await registrarBaixa(body))
  } catch (e) {
    return tratarErro(e)
  }
}
