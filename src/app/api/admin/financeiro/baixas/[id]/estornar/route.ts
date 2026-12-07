import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { estornarBaixa } from '@/server/services/financeiro'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json().catch(() => ({}))
    await estornarBaixa(id, body.motivo)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
