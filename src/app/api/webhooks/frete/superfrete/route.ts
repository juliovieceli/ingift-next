import { createServiceClient } from '@/server/supabase/service'
import { enviarEmailEnvioPostado } from '@/server/email/pedido'

export async function POST(request: Request) {
  const body = await request.text()
  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(body)
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  const secret = process.env.SUPERFRETE_WEBHOOK_SECRET
  const headerSecret = request.headers.get('x-superfrete-secret')
  if (secret && headerSecret !== secret) {
    return new Response('Unauthorized', { status: 401 })
  }

  const eventId = String(payload.id ?? payload.event_id ?? `${Date.now()}`)
  const eventType = String(payload.event ?? payload.type ?? 'unknown')
  const orderId = String(payload.order_id ?? payload.id ?? '')

  const supabase = createServiceClient()
  const { error: logErr } = await supabase.from('FreteWebhookEvento').insert({
    provedor: 'superfrete',
    providerEventId: eventId,
    tipo: eventType,
    payload,
  })
  if (logErr && !logErr.message.includes('duplicate')) {
    return new Response(logErr.message, { status: 500 })
  }

  const { data: envio } = await supabase
    .from('PrePedidoEnvio')
    .select('id, prePedidoId, pedidoVendaId, codigoRastreio, status')
    .eq('providerEnvioId', orderId)
    .maybeSingle()

  if (!envio) {
    return new Response(JSON.stringify({ received: true, skipped: true }), { status: 200 })
  }

  const { data: pre } = await supabase
    .from('PrePedido')
    .select('clienteId')
    .eq('id', envio.prePedidoId)
    .single()

  const { data: cliente } = pre?.clienteId
    ? await supabase.from('Cliente').select('email, nome').eq('id', pre.clienteId).single()
    : { data: null }

  let novoStatus = envio.status
  if (eventType === 'order.posted' || eventType === 'order.shipped') novoStatus = 'postado'
  if (eventType === 'order.delivered') novoStatus = 'entregue'
  if (eventType === 'order.released' || eventType === 'order.generated') {
    if (envio.status !== 'postado' && envio.status !== 'entregue') {
      novoStatus = 'etiqueta_emitida'
    }
  }

  await supabase
    .from('PrePedidoEnvio')
    .update({
      status: novoStatus,
      codigoRastreio: String(payload.tracking ?? envio.codigoRastreio ?? ''),
    })
    .eq('id', envio.id)

  await supabase.from('PrePedidoEnvioEvento').insert({
    prePedidoEnvioId: envio.id,
    origem: 'superfrete',
    tipo: eventType,
    descricao: eventType,
    payload,
  })

  if (eventType === 'order.posted' && envio.pedidoVendaId) {
    const { data: statusEnviado } = await supabase
      .from('PedidoVendaStatus')
      .select('id')
      .eq('codigo', 'enviado')
      .single()
    if (statusEnviado) {
      await supabase.rpc('atualizarStatusPedidoVenda', {
        p_pedidoVendaId: envio.pedidoVendaId,
        p_statusId: statusEnviado.id,
        p_observacoes: 'Postado via SuperFrete',
      })
    }
    if (cliente?.email && envio.pedidoVendaId) {
      const { data: pedido } = await supabase
        .from('PedidoVenda')
        .select('numeroSequencial')
        .eq('id', envio.pedidoVendaId)
        .single()
      await enviarEmailEnvioPostado({
        email: cliente.email,
        nome: cliente.nome,
        numeroPedido: Number(pedido?.numeroSequencial ?? 0),
        codigoRastreio: String(payload.tracking ?? envio.codigoRastreio ?? ''),
      })
    }
  }

  return new Response(JSON.stringify({ received: true }), { status: 200 })
}
