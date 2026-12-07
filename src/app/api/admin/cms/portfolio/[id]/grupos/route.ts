import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { sincronizarGruposItem } from '@/server/services/cms'

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const { grupoIds } = await request.json()
    await sincronizarGruposItem(id, grupoIds ?? [])
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
