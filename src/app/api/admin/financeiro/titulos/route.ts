import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { criarTitulo, listarTitulos } from '@/server/services/financeiro'
import type { FinanceiroTitulo } from '@/tipos/database'

export async function GET(request: Request) {
  try {
    await exigirAdmin()
    const { searchParams } = new URL(request.url)
    const tipoParam = searchParams.get('tipo')
    const statusParam = searchParams.get('status')
    const filtros: { tipo?: 'receita' | 'despesa'; status?: FinanceiroTitulo['status'] } = {}
    if (tipoParam && tipoParam !== 'todos') filtros.tipo = tipoParam as 'receita' | 'despesa'
    if (statusParam && statusParam !== 'todos') {
      filtros.status = statusParam as FinanceiroTitulo['status']
    }
    return ok(await listarTitulos(filtros))
  } catch (e) {
    return tratarErro(e)
  }
}

export async function POST(request: Request) {
  try {
    await exigirAdmin()
    const body = await request.json()
    await criarTitulo(body)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
