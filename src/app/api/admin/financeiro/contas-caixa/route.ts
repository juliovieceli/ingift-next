import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarContasCaixa, salvarContaCaixa } from '@/server/services/financeiro'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarContasCaixa())
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    await salvarContaCaixa(null, body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
