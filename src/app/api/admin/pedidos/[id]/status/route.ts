import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { atualizarStatusPedido } from '@/server/services/pedido'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const { statusId, observacoes } = await request.json()
    const result = await atualizarStatusPedido(id, statusId, observacoes)
    return ok(result)
  } catch (e) {
    return tratarErro(e)
  }
}
