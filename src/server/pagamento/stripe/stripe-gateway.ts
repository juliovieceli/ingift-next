import Stripe from 'stripe'
import type { GatewayPagamento } from '../gateway'
import type { CheckoutCriado, CriarCheckoutInput, EventoWebhookPagamento } from '../types'

export class StripeGateway implements GatewayPagamento {
  readonly codigo = 'stripe' as const

  private client() {
    const key = process.env.STRIPE_SECRET_KEY
    if (!key) throw new Error('STRIPE_SECRET_KEY não configurada')
    return new Stripe(key)
  }

  async criarCheckout(input: CriarCheckoutInput): Promise<CheckoutCriado> {
    const stripe = this.client()
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'brl',
            product_data: {
              name: `Compra #${input.numeroSequencial}`,
            },
            unit_amount: Math.round(input.valorTotal * 100),
          },
          quantity: 1,
        },
      ],
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      metadata: {
        prePedidoId: input.prePedidoId,
        metodoPagamento: input.metodoPagamento,
      },
    })
    return {
      url: session.url,
      providerCheckoutId: session.id,
    }
  }

  async parseWebhook(rawBody: string, headers: Headers): Promise<EventoWebhookPagamento> {
    const sig = headers.get('stripe-signature')
    if (!sig) throw new Error('Missing stripe-signature')
    const secret = process.env.STRIPE_WEBHOOK_SECRET
    if (!secret) throw new Error('STRIPE_WEBHOOK_SECRET não configurada')

    const stripe = this.client()
    const event = stripe.webhooks.constructEvent(rawBody, sig, secret)

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session
      return {
        tipo: event.type,
        providerEventId: event.id,
        prePedidoId: session.metadata?.prePedidoId,
        providerPaymentId:
          typeof session.payment_intent === 'string'
            ? session.payment_intent
            : session.payment_intent?.id,
        providerCheckoutId: session.id,
        metadata: session as unknown as Record<string, unknown>,
      }
    }

    if (event.type === 'checkout.session.expired') {
      const session = event.data.object as Stripe.Checkout.Session
      return {
        tipo: event.type,
        providerEventId: event.id,
        prePedidoId: session.metadata?.prePedidoId,
        providerCheckoutId: session.id,
        metadata: session as unknown as Record<string, unknown>,
      }
    }

    return {
      tipo: event.type,
      providerEventId: event.id,
      metadata: event.data.object as unknown as Record<string, unknown>,
    }
  }
}
