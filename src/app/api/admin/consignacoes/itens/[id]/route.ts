import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { atualizarItem } from '@/server/services/consignacao'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json()
    await atualizarItem({ itemId: id, ...body })
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
