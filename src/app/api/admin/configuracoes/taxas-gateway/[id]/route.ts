import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { atualizarTaxaGateway } from '@/server/services/taxasGateway'

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    const body = await request.json()
    await atualizarTaxaGateway(id, body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
