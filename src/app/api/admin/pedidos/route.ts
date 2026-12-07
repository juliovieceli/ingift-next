import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { criarPedidoOrcamento, listarPedidos } from '@/server/services/pedido'

export async function GET(request: Request) {
  try {
    await exigirAdmin()
    const sp = new URL(request.url).searchParams
    const tipo = sp.get('tipo') ?? undefined
    const statusCodigo = sp.get('status') ?? undefined
    return ok(
      await listarPedidos({
        ...(tipo ? { tipo } : {}),
        ...(statusCodigo ? { statusCodigo } : {}),
      })
    )
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    if (!body.clienteId) throw new Error('clienteId obrigatório')
    const id = await criarPedidoOrcamento({
      clienteId: body.clienteId,
      observacoes: body.observacoes,
      configuracaoImpressoraId: body.configuracaoImpressoraId,
    })
    return ok(id)
  } catch (e) {
    return tratarErro(e)
  }
}
