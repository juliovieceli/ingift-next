import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import {
  removerItemDoPedido,
  salvarItemAvulsoNoPedido,
  salvarItemPecaNoPedido,
} from '@/server/services/pedido'

type Ctx = { params: Promise<{ id: string }> }

export async function POST(request: Request, ctx: Ctx) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    const body = await request.json()
    if (body.tipo === 'avulso') {
      return ok(await salvarItemAvulsoNoPedido(id, body))
    }
    return ok(await salvarItemPecaNoPedido(id, body))
  } catch (e) {
    return tratarErro(e)
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    const itemId = new URL(request.url).searchParams.get('itemId')
    if (!itemId) throw new Error('itemId obrigatório')
    await removerItemDoPedido(id, itemId)
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
