import type { GatewayPagamento } from './gateway'
import { StripeGateway } from './stripe/stripe-gateway'

export class AsaasGateway implements GatewayPagamento {
  readonly codigo = 'asaas' as const

  async criarCheckout(): Promise<never> {
    throw new Error('Gateway Asaas ainda não implementado')
  }

  async parseWebhook(): Promise<never> {
    throw new Error('Gateway Asaas ainda não implementado')
  }
}

export function obterGatewayPagamento(): GatewayPagamento {
  const codigo = (process.env.PAYMENT_PROVIDER ?? 'stripe').toLowerCase()
  if (codigo === 'stripe') return new StripeGateway()
  if (codigo === 'asaas') return new AsaasGateway()
  throw new Error(`Provedor de pagamento não suportado: ${codigo}`)
}
