import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { createClient } from '@/server/supabase/server'
import { excluirMovimentacao, obterMovimentacao } from '@/server/services/estoque'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const mov = await obterMovimentacao(id)
    if (!mov) return ok(null)

    const supabase = await createClient()
    const { data: titulo } = await supabase
      .from('FinanceiroTitulo')
      .select('id, descricao, valor, status')
      .eq('movimentacaoEstoqueId', id)
      .maybeSingle()

    return ok({ ...mov, tituloFinanceiro: titulo })
  } catch (e) {
    return tratarErro(e)
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirAdmin()
    const { id } = await params
    const body = await request.json().catch(() => ({}))
    await excluirMovimentacao(id, body.motivo)
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
