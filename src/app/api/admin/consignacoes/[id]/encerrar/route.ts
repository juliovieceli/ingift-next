import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { encerrar } from '@/server/services/consignacao'

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    await encerrar(id)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
