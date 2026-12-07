import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarMovimentacoesMaterial } from '@/server/services/estoque'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    return ok(await listarMovimentacoesMaterial(id))
  } catch (e) {
    return tratarErro(e)
  }
}
