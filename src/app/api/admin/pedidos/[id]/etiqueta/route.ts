import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { emitirEtiquetaPedido } from '@/server/services/etiqueta'

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    const body = await request.json().catch(() => ({}))
    const result = await emitirEtiquetaPedido(id, {
      invoiceKey: body.invoiceKey ? String(body.invoiceKey) : undefined,
      invoiceNumber: body.invoiceNumber ? String(body.invoiceNumber) : undefined,
      nonCommercial: body.nonCommercial !== false,
    })
    return ok(result)
  } catch (e) {
    return tratarErro(e)
  }
}
