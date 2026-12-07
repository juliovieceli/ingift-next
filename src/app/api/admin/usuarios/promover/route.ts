import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { promoverUsuarioAAdmin } from '@/server/services/usuariosAdmin'

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    const email = typeof body.email === 'string' ? body.email : ''
    // Ação fixa no servidor — não aceita papel arbitrário do body.
    const resultado = await promoverUsuarioAAdmin(email)
    return ok(resultado)
  } catch (e) {
    return tratarErro(e)
  }
}
