import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { obterPedido, atualizarStatusPedido } from '@/server/services/pedido'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const pedido = await obterPedido(id)
    return ok(pedido)
  } catch (e) {
    return tratarErro(e)
  }
}
