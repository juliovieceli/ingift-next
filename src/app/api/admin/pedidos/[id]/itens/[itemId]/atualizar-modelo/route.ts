import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { atualizarPrecosDoModeloNoItem } from '@/server/services/pedido'

type Ctx = { params: Promise<{ id: string; itemId: string }> }

export async function POST(_request: Request, ctx: Ctx) {
  try {
    await exigirAdmin()
    const { id, itemId } = await ctx.params
    return ok(await atualizarPrecosDoModeloNoItem(id, itemId))
  } catch (e) {
    return tratarErro(e)
  }
}
