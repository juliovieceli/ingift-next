import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarStatusPedidoTodos, salvarStatusPedido } from '@/server/services/configuracao'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarStatusPedidoTodos())
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    await salvarStatusPedido(null, body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
