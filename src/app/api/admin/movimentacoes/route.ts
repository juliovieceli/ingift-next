import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { listarMovimentacoes, criarMovimentacao } from '@/server/services/estoque'

export async function GET(request: Request) {
  try {
    await exigirAdmin()
    const { searchParams } = new URL(request.url)
    const limite = Number(searchParams.get('limite') ?? 100)
    return ok(await listarMovimentacoes(limite))
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    const data = await criarMovimentacao(body)
    return ok(data)
  } catch (e) {
    return tratarErro(e)
  }
}
