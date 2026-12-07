import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { obterConsignacao } from '@/server/services/consignacao'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    return ok(await obterConsignacao(id))
  } catch (e) {
    return tratarErro(e)
  }
}
