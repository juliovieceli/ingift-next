import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { converterPrePedido } from '@/server/services/marketplace'

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const pedidoId = await converterPrePedido(id)
    return ok(pedidoId)
  } catch (e) {
    return tratarErro(e)
  }
}
