import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { atualizarItemPedido } from '@/server/services/pedido'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; itemId: string }> },
) {
  try {
    await exigirAdmin()
    const { id, itemId } = await params
    const body = await request.json() as { descricao?: string; quantidade?: number; valorTotal?: number }
    await atualizarItemPedido(id, itemId, {
      descricao: String(body.descricao ?? ''),
      quantidade: Number(body.quantidade),
      valorTotal: Number(body.valorTotal),
    })
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
