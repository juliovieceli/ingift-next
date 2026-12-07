import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { atualizarImpressora, excluirImpressora } from '@/server/services/impressora'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json()
    await atualizarImpressora(id, body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    await excluirImpressora(id)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
