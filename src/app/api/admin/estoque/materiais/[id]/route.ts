import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { atualizarMaterial } from '@/server/services/estoque'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json()
    await atualizarMaterial(id, body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
