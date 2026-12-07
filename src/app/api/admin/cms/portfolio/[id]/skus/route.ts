import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import {
  listarModelosProduto,
  listarSkusProduto,
  salvarSku,
  sincronizarModelosProduto,
} from '@/server/services/produtoSku'

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    const [skus, modelos] = await Promise.all([listarSkusProduto(id), listarModelosProduto(id)])
    return ok({ skus, modelos })
  } catch (e) {
    return tratarErro(e)
  }
}

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    const body = await request.json() as {
      modelos?: { modeloId: string; quantidade: number; ordem?: number }[]
      skus?: Record<string, unknown>[]
    }
    if (body.modelos) await sincronizarModelosProduto(id, body.modelos)
    if (body.skus) {
      for (const sku of body.skus) {
        const skuId = typeof sku.id === 'string' ? sku.id : null
        await salvarSku(skuId, {
          portfolioItemId: id,
          rotulo: String(sku.rotulo ?? 'Padrão'),
          corId: (sku.corId as string) || null,
          precoVenda: sku.precoVenda == null ? null : Number(sku.precoVenda),
          estoque: Number(sku.estoque ?? 0),
          ativo: sku.ativo !== false,
          ordem: Number(sku.ordem ?? 0),
          exigeTexto: Boolean(sku.exigeTexto),
          codigo: (sku.codigo as string) || null,
        })
      }
    }
    return ok(null)
  } catch (e) {
    return tratarErro(e)
  }
}
