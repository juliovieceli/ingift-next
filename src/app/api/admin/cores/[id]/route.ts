import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { excluirCor, salvarCor } from '@/server/services/cores'

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    const body = await request.json()
    await salvarCor(id, body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    await excluirCor(id)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
