import { Resend } from 'resend'

function clienteResend() {
  const key = process.env.RESEND_API_KEY
  if (!key) throw new Error('RESEND_API_KEY não configurada')
  return new Resend(key)
}

function remetente() {
  const from = process.env.RESEND_FROM?.trim()
  if (!from) throw new Error('RESEND_FROM não configurada')
  return from
}

export async function enviarEmailConfirmacao(opts: {
  para: string
  nome: string
  urlConfirmacao: string
}) {
  const resend = clienteResend()
  const { error } = await resend.emails.send({
    from: remetente(),
    to: opts.para,
    subject: 'Confirme seu e-mail — InGift',
    html: `
      <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
        <h1 style="font-size: 1.25rem;">Olá${opts.nome ? `, ${opts.nome}` : ''}!</h1>
        <p>Obrigado por se cadastrar na InGift. Confirme seu e-mail para ativar a conta e comprar na loja.</p>
        <p style="margin: 24px 0;">
          <a href="${opts.urlConfirmacao}"
             style="display: inline-block; background: #0d9488; color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            Confirmar e-mail
          </a>
        </p>
        <p style="font-size: 0.875rem; color: #666;">
          Se o botão não funcionar, copie e cole este link no navegador:<br/>
          <a href="${opts.urlConfirmacao}">${opts.urlConfirmacao}</a>
        </p>
        <p style="font-size: 0.75rem; color: #999;">O link expira em 24 horas. Se você não criou esta conta, ignore este e-mail.</p>
      </div>
    `,
  })
  if (error) throw new Error(error.message)
}
