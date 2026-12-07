import { exigirCliente } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarComprasCliente, obterPerfilCliente, atualizarPerfilCliente } from '@/server/services/loja'

export async function GET() {
  try {
    const sessao = await exigirCliente()
    return ok(await listarComprasCliente(sessao.user.id))
  } catch (e) {
    return tratarErro(e)
  }
}

export async function PATCH(request: Request) {
  try {
    const sessao = await exigirCliente()
    const dados = await request.json()
    await atualizarPerfilCliente(sessao.user.id, dados)
    return ok(await obterPerfilCliente(sessao.user.id))
  } catch (e) {
    return tratarErro(e)
  }
}
