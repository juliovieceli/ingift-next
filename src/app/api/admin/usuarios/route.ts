import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarUsuariosAdmin } from '@/server/services/usuariosAdmin'

export async function GET() {
  try {
    await exigirAdmin()
    const usuarios = await listarUsuariosAdmin()
    return ok(usuarios)
  } catch (e) {
    return tratarErro(e)
  }
}
