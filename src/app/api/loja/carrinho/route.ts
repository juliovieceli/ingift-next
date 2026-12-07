import { ok, tratarErro } from '@/server/api-response'
import { obterCarrinho, obterCarrinhoDetalhado, atualizarCarrinho } from '@/server/services/loja'

export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    if (url.searchParams.get('detalhado') === '1') {
      return ok(await obterCarrinhoDetalhado())
    }
    return ok(await obterCarrinho())
  } catch (e) {
    return tratarErro(e)
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json()
    return ok(
      await atualizarCarrinho({
        portfolioItemId: body.portfolioItemId,
        quantidade: Number(body.quantidade ?? 0),
        skuId: body.skuId ?? null,
        textoPersonalizado: body.textoPersonalizado ?? null,
      }),
    )
  } catch (e) {
    return tratarErro(e)
  }
}
