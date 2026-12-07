import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { ajustarEstoqueSku, excluirSku, salvarSku } from '@/server/services/produtoSku'

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    const body = await request.json()
    if (typeof body.estoque === 'number' && Object.keys(body).length === 1) {
      await ajustarEstoqueSku(id, body.estoque, body.observacao)
    } else {
      await salvarSku(id, body)
      if (typeof body.estoque === 'number') {
        await ajustarEstoqueSku(id, body.estoque, body.observacao)
      }
    }
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    await excluirSku(id)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
