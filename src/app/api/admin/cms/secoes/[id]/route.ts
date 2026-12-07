import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { salvarSecao } from '@/server/services/cms'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json()
    await salvarSecao(id, body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
