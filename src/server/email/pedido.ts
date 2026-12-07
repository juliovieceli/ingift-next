import { Resend } from 'resend'
import { createServiceClient } from '@/server/supabase/service'

function clienteResend() {
  const key = process.env.RESEND_API_KEY
  if (!key) return null
  return new Resend(key)
}

function remetente() {
  return process.env.RESEND_FROM?.trim() ?? null
}

export async function enviarEmailPagamentoConfirmado(prePedidoId: string) {
  const resend = clienteResend()
  const from = remetente()
  if (!resend || !from) return

  const supabase = createServiceClient()
  const { data: pre } = await supabase
    .from('PrePedido')
    .select('numeroSequencial, valorTotal, clienteId')
    .eq('id', prePedidoId)
    .single()

  if (!pre?.clienteId) return

  const { data: cliente } = await supabase
    .from('Cliente')
    .select('email, nome')
    .eq('id', pre.clienteId)
    .single()

  if (!cliente?.email) return

  await resend.emails.send({
    from,
    to: cliente.email,
    subject: `Pagamento confirmado — Compra #${pre?.numeroSequencial ?? ''}`,
    html: `
      <p>Olá${cliente.nome ? `, ${cliente.nome}` : ''}!</p>
      <p>Recebemos seu pagamento da compra <strong>#${pre?.numeroSequencial ?? ''}</strong>.</p>
      <p>Valor: R$ ${Number(pre?.valorTotal ?? 0).toFixed(2)}</p>
      <p>Em breve iniciaremos a preparação do seu pedido. Acompanhe em Meus pedidos no site.</p>
    `,
  })
}

export async function enviarEmailEnvioPostado(opts: {
  email: string
  nome?: string
  numeroPedido: number
  codigoRastreio?: string
}) {
  const resend = clienteResend()
  const from = remetente()
  if (!resend || !from) return

  await resend.emails.send({
    from,
    to: opts.email,
    subject: `Seu pedido #${opts.numeroPedido} foi enviado`,
    html: `
      <p>Olá${opts.nome ? `, ${opts.nome}` : ''}!</p>
      <p>Seu pedido <strong>#${opts.numeroPedido}</strong> foi postado e está a caminho.</p>
      ${opts.codigoRastreio ? `<p>Código de rastreio: <strong>${opts.codigoRastreio}</strong></p>` : ''}
    `,
  })
}
