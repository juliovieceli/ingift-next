import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import {
  atualizarModeloCompleto,
  atualizarModeloPeca,
  excluirModeloPeca,
  favoritarModeloPeca,
  renomearModeloPeca,
} from '@/server/services/modeloPeca'

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    const body = await request.json()
    if (typeof body.favorito === 'boolean') {
      await favoritarModeloPeca(id, body.favorito)
      return ok({ ok: true })
    }
    if (body.peca && body.config && body.params && typeof body.nome === 'string') {
      await atualizarModeloCompleto(id, {
        nome: body.nome,
        peca: body.peca,
        config: body.config,
        params: body.params,
        configuracaoImpressoraId: body.configuracaoImpressoraId ?? null,
        urlModelo: body.urlModelo === undefined ? undefined : (body.urlModelo as string | null),
        urlsImagem: Array.isArray(body.urlsImagem) ? (body.urlsImagem as string[]) : undefined,
      })
      return ok({ ok: true })
    }
    if (
      typeof body.nome === 'string' ||
      body.observacoes !== undefined ||
      body.urlModelo !== undefined ||
      body.urlsImagem !== undefined
    ) {
      if (typeof body.nome === 'string' && Object.keys(body).length === 1) {
        await renomearModeloPeca(id, body.nome)
        return ok({ ok: true })
      }
      await atualizarModeloPeca(id, {
        nome: typeof body.nome === 'string' ? body.nome : undefined,
        observacoes: body.observacoes === undefined ? undefined : (body.observacoes as string | null),
        urlModelo: body.urlModelo === undefined ? undefined : (body.urlModelo as string | null),
        urlsImagem: Array.isArray(body.urlsImagem) ? (body.urlsImagem as string[]) : undefined,
      })
      return ok({ ok: true })
    }
    return ok({ ok: false }, 400)
  } catch (e) {
    return tratarErro(e)
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  try {
    await exigirAdmin()
    const { id } = await ctx.params
    await excluirModeloPeca(id)
    return ok({ ok: true })
  } catch (e) {
    return tratarErro(e)
  }
}
