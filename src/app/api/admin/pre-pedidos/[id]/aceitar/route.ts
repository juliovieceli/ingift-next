import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { aceitarPrePedido } from '@/server/services/marketplace'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const { clienteId } = await request.json()
    const pedidoId = await aceitarPrePedido(id, clienteId)
    return ok(pedidoId)
  } catch (e) {
    return tratarErro(e)
  }
}
