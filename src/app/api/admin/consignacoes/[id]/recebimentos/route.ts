import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarRecebimentosConsignacao } from '@/server/services/consignacao'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    return ok(await listarRecebimentosConsignacao(id))
  } catch (e) {
    return tratarErro(e)
  }
}
