import { ok, tratarErro } from '@/server/api-response'
import { obterSessao } from '@/server/auth'

export async function GET() {
  try {
    const sessao = await obterSessao()
    if (!sessao) {
      return ok({ logado: false as const })
    }
    return ok({
      logado: true as const,
      nome: sessao.perfil.nomeCompleto,
      papel: sessao.perfil.papel,
    })
  } catch (e) {
    return tratarErro(e)
  }
}
