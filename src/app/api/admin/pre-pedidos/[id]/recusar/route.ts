import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { recusarPrePedido } from '@/server/services/marketplace'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const { motivo } = await request.json()
    await recusarPrePedido(id, motivo)
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
