import { ok, tratarErro } from '@/server/api-response'
import { listarSkusPublicos } from '@/server/services/produtoSku'
import { createClient } from '@/server/supabase/server'
import { listarCores } from '@/server/services/cores'

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await ctx.params
    const supabase = await createClient()
    const { data: item, error } = await supabase
      .from('PortfolioItemPublico')
      .select('*')
      .eq('slug', slug)
      .maybeSingle()
    if (error) throw error
    if (!item) return ok(null)
    const [skus, cores] = await Promise.all([
      listarSkusPublicos(item.id as string),
      listarCores(false),
    ])
    const coresMap = new Map(cores.map((c) => [c.id, c]))
    return ok({
      item,
      skus: skus.map((s) => ({
        ...s,
        cor: s.corId ? coresMap.get(s.corId) ?? null : null,
        esgotado:
          !s.ativo ||
          s.vendavel <= 0 ||
          (s.corId != null && !coresMap.has(s.corId)),
      })),
    })
  } catch (e) {
    return tratarErro(e)
  }
}
