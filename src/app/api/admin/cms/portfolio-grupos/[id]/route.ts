import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { salvarPortfolioGrupo, excluirPortfolioGrupo } from '@/server/services/cms'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json()
    await salvarPortfolioGrupo(id, body)
    return ok({ ok: true })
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
    await excluirPortfolioGrupo(id)
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
