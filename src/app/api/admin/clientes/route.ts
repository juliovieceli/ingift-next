import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { criarCliente, listarClientes } from '@/server/services/cliente'

export async function GET() {
  try {
    await exigirAdmin()
    return ok(await listarClientes())
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    return ok(await criarCliente(body))
  } catch (e) {
    return tratarErro(e)
  }
}
