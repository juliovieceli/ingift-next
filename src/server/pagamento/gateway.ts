import type { CheckoutCriado, CriarCheckoutInput, EventoWebhookPagamento } from './types'

export interface GatewayPagamento {
  readonly codigo: 'stripe' | 'asaas'
  criarCheckout(input: CriarCheckoutInput): Promise<CheckoutCriado>
  parseWebhook(rawBody: string, headers: Headers): Promise<EventoWebhookPagamento>
}
