import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { marcarVendido } from '@/server/services/consignacao'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const { vendido } = await request.json()
    await marcarVendido(id, Boolean(vendido))
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
