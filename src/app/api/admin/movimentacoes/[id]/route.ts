import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { obterMovimentacao, excluirMovimentacao } from '@/server/services/estoque'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    return ok(await obterMovimentacao(id))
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
    await excluirMovimentacao(id, body.motivo)
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
