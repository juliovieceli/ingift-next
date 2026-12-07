import { headers } from 'next/headers'
import { obterGatewayPagamento } from '@/server/pagamento/registry'
import { orquestradorPagamento } from '@/server/pagamento/orquestrador'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ provedor: string }> }
) {
  const { provedor } = await params
  const gateway = obterGatewayPagamento()
  if (gateway.codigo !== provedor) {
    return new Response('Provedor não corresponde à configuração', { status: 400 })
  }
  const body = await request.text()
  try {
    await orquestradorPagamento.processarWebhook(body, await headers())
    return new Response(JSON.stringify({ received: true }), { status: 200 })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Webhook error'
    return new Response(msg, { status: 400 })
  }
}
