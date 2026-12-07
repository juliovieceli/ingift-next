import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { salvarStatusPedido } from '@/server/services/configuracao'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json()
    await salvarStatusPedido(id, body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
