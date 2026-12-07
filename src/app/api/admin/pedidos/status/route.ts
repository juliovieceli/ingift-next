import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarStatusPedido } from '@/server/services/pedido'

export async function GET(request: Request) {
  try {
    await exigirAdmin()
    const tipo = new URL(request.url).searchParams.get('tipo') ?? undefined
    return ok(await listarStatusPedido(tipo))
  } catch (e) {
    return tratarErro(e)
  }
}
