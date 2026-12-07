import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { consignarPedido } from '@/server/services/pedido'

type Ctx = { params: Promise<{ id: string }> }

export async function POST(request: Request, ctx: Ctx) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    const body = await request.json().catch(() => ({}))
    return ok(await consignarPedido(id, body.consignacaoId))
  } catch (e) {
    return tratarErro(e)
  }
}
