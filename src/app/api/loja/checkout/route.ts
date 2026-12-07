import { exigirCliente } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { orquestradorPagamento } from '@/server/pagamento/orquestrador'
import { obterSessionCarrinho } from '@/server/services/loja'
import { mapFreteParaRpc, revalidarFreteSelecionado } from '@/server/services/frete'
import type { FreteSelecionado } from '@/server/frete/types'

export async function POST(request: Request) {
  try {
    const sessao = await exigirCliente()
    const body = await request.json()
    const {
      enderecoEntrega,
      salvarEndereco,
      documento,
      telefone,
      freteSelecionado,
      metodoPagamento = 'cartao_credito',
    } = body

    const freteClient = freteSelecionado as FreteSelecionado
    if (!freteClient?.id || freteClient.price == null) {
      return tratarErro(new Error('Selecione uma opção de frete'))
    }

    const cepDestino = String(enderecoEntrega?.cep ?? '').replace(/\D/g, '')
    if (!cepDestino || cepDestino.length < 8) {
      return tratarErro(new Error('CEP de entrega inválido'))
    }

    const frete = await revalidarFreteSelecionado(freteClient, cepDestino)

    const sessionId = await obterSessionCarrinho()
    const result = await orquestradorPagamento.iniciarCheckoutLoja({
      userId: sessao.user.id,
      sessionId,
      enderecoEntrega,
      documento: String(documento ?? ''),
      telefone: String(telefone ?? ''),
      salvarEndereco: Boolean(salvarEndereco),
      freteSelecionado: mapFreteParaRpc(frete),
      metodoPagamento,
      valorFrete: Number(frete.price),
    })

    return ok(result)
  } catch (e) {
    return tratarErro(e)
  }
}
