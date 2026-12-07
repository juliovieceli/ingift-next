import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { reverterPedido } from '@/server/services/consignacao'

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const { pedidoVendaId } = await request.json()
    if (!pedidoVendaId || typeof pedidoVendaId !== 'string') {
      throw new Error('pedidoVendaId é obrigatório')
    }
    await reverterPedido(pedidoVendaId)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
