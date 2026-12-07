import { headers } from 'next/headers'
import { orquestradorPagamento } from '@/server/pagamento/orquestrador'

export async function POST(request: Request) {
  const body = await request.text()
  try {
    await orquestradorPagamento.processarWebhook(body, await headers())
    return new Response(JSON.stringify({ received: true }), { status: 200 })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Webhook error'
    return new Response(msg, { status: 400 })
  }
}
