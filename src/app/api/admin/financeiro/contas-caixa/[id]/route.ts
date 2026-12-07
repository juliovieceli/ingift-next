import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { excluirContaCaixa, salvarContaCaixa } from '@/server/services/financeiro'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json()
    await salvarContaCaixa(id, body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    await excluirContaCaixa(id)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
