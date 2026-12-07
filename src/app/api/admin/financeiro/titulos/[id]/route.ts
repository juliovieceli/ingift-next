import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { atualizarTitulo, excluirTitulo } from '@/server/services/financeiro'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json()
    await atualizarTitulo(id, body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json().catch(() => ({}))
    await excluirTitulo(id, body.motivo)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
