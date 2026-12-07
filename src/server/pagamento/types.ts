export interface CriarCheckoutInput {
  prePedidoId: string
  numeroSequencial: number
  valorTotal: number
  metodoPagamento: string
  successUrl: string
  cancelUrl: string
}

export interface CheckoutCriado {
  url: string | null
  providerCheckoutId: string
}

export interface EventoWebhookPagamento {
  tipo: string
  providerEventId: string
  prePedidoId?: string
  providerPaymentId?: string
  providerCheckoutId?: string
  metadata: Record<string, unknown>
}
