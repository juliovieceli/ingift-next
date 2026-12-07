import { createClient } from '@/server/supabase/server'
import { createServiceClient } from '@/server/supabase/service'
import { enviarEmailPagamentoConfirmado } from '../email/pedido'
import { obterGatewayPagamento } from './registry'
import type { EventoWebhookPagamento } from './types'

export class OrquestradorPagamento {
  private gateway = obterGatewayPagamento()

  async iniciarCheckoutLoja(input: {
    userId: string
    sessionId: string
    enderecoEntrega: Record<string, string>
    documento: string
    telefone: string
    salvarEndereco: boolean
    freteSelecionado: Record<string, unknown>
    metodoPagamento: string
    valorFrete: number
  }) {
    const supabase = await createClient()
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

    const { data: prePedidoId, error } = await supabase.rpc('criarPrePedidoLoja', {
      p_sessionId: input.sessionId,
      p_userId: input.userId,
      p_enderecoEntrega: input.enderecoEntrega,
      p_documento: input.documento,
      p_telefone: input.telefone,
      p_salvarEndereco: input.salvarEndereco,
      p_freteSelecionado: input.freteSelecionado,
      p_metodoPagamento: input.metodoPagamento,
      p_valorFrete: input.valorFrete,
      p_provedor: this.gateway.codigo,
    })
    if (error) throw error

    const { data: prePedido } = await supabase
      .from('PrePedido')
      .select('numeroSequencial, valorTotal')
      .eq('id', prePedidoId)
      .single()

    const checkout = await this.gateway.criarCheckout({
      prePedidoId: String(prePedidoId),
      numeroSequencial: Number(prePedido?.numeroSequencial ?? 0),
      valorTotal: Number(prePedido?.valorTotal ?? 0),
      metodoPagamento: input.metodoPagamento,
      successUrl: `${siteUrl}/conta/pedidos?sucesso=1&prePedido=${prePedidoId}`,
      cancelUrl: `${siteUrl}/loja/checkout?cancelado=1`,
    })

    const { error: regErr } = await supabase.rpc('registrarCheckoutPagamento', {
      p_prePedidoId: prePedidoId,
      p_providerCheckoutId: checkout.providerCheckoutId,
      p_metadata: { url: checkout.url },
    })
    if (regErr) throw regErr

    return { url: checkout.url, prePedidoId: String(prePedidoId) }
  }

  async processarWebhook(rawBody: string, headers: Headers) {
    const evento = await this.gateway.parseWebhook(rawBody, headers)
    await this.aplicarEvento(evento)
    return evento
  }

  private async aplicarEvento(evento: EventoWebhookPagamento) {
    const supabase = createServiceClient()

    const { error: logErr } = await supabase.from('PagamentoWebhookEvento').insert({
      provedor: this.gateway.codigo,
      providerEventId: evento.providerEventId,
      tipo: evento.tipo,
      payload: evento.metadata,
    })
    if (logErr && !logErr.message.includes('duplicate')) throw logErr

    if (evento.tipo === 'checkout.session.completed' && evento.prePedidoId) {
      const { error } = await supabase.rpc('confirmarPagamentoPrePedido', {
        p_prePedidoId: evento.prePedidoId,
        p_provedor: this.gateway.codigo,
        p_providerPaymentId: evento.providerPaymentId ?? evento.providerCheckoutId,
        p_metadata: evento.metadata,
      })
      if (error) throw error

      try {
        await enviarEmailPagamentoConfirmado(evento.prePedidoId)
      } catch {
        // falha no envio não deve reverter o pagamento confirmado
      }
    }

    if (evento.tipo === 'checkout.session.expired' && evento.prePedidoId) {
      const { error } = await supabase.rpc('marcarPrePedidoExpirado', {
        p_prePedidoId: evento.prePedidoId,
      })
      if (error) throw error
    }
  }
}

export const orquestradorPagamento = new OrquestradorPagamento()
