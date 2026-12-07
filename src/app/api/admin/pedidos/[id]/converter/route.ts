import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { converterPedidoParaVenda } from '@/server/services/pedido'

type Ctx = { params: Promise<{ id: string }> }

export async function POST(_request: Request, ctx: Ctx) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    return ok(await converterPedidoParaVenda(id))
  } catch (e) {
    return tratarErro(e)
  }
}
