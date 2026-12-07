import { ok, tratarErro } from '@/server/api-response'
import { ErroAuth, exigirAdmin } from '@/server/auth'
import { fecharFinanceiroPedido } from '@/server/services/pedido'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json()
    const canal = body.canal as string
    if (canal !== 'presencial' && canal !== 'shopee') {
      throw new ErroAuth('Canal inválido — use presencial ou shopee', 400)
    }
    const valorVenda = Number(body.valorVenda)
    if (!(valorVenda > 0)) {
      throw new ErroAuth('Valor da venda deve ser positivo', 400)
    }
    const valorTaxa = canal === 'shopee' ? Number(body.valorTaxa ?? 0) : 0
    if (valorTaxa < 0 || valorTaxa > valorVenda) {
      throw new ErroAuth('Valor da taxa inválido', 400)
    }

    const data = await fecharFinanceiroPedido({
      pedidoId: id,
      canal,
      valorVenda,
      valorTaxa,
      observacoes: body.observacoes,
    })
    return ok(data)
  } catch (e) {
    return tratarErro(e)
  }
}
