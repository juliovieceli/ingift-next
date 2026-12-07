import { createHash, randomBytes } from 'node:crypto'
import { ErroAuth } from '@/server/auth'
import { createServiceClient } from '@/server/supabase/service'
import { enviarEmailConfirmacao } from '@/server/email/resend'

const TTL_MS = 24 * 60 * 60 * 1000

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export async function criarEEnviarConfirmacao(opts: {
  userId: string
  email: string
  nome: string
}) {
  const service = createServiceClient()
  const token = randomBytes(32).toString('hex')
  const tokenHash = hashToken(token)
  const expiresAt = new Date(Date.now() + TTL_MS).toISOString()

  await service
    .from('ConfirmacaoEmail')
    .update({ usedAt: new Date().toISOString() })
    .eq('userId', opts.userId)
    .is('usedAt', null)

  const { error } = await service.from('ConfirmacaoEmail').insert({
    userId: opts.userId,
    tokenHash,
    expiresAt,
  })
  if (error) throw new Error(error.message)

  const urlConfirmacao = `${siteUrl()}/conta/confirmar?token=${token}`
  await enviarEmailConfirmacao({
    para: opts.email,
    nome: opts.nome,
    urlConfirmacao,
  })
}

export async function confirmarEmailComToken(token: string): Promise<{ email: string }> {
  if (!token || token.length < 32) {
    throw new ErroAuth('Token inválido', 400)
  }

  const service = createServiceClient()
  const tokenHash = hashToken(token)

  const { data: row, error } = await service
    .from('ConfirmacaoEmail')
    .select('id, userId, expiresAt, usedAt')
    .eq('tokenHash', tokenHash)
    .maybeSingle()

  if (error) throw new Error(error.message)
  if (!row) throw new ErroAuth('Link de confirmação inválido ou já usado', 400)
  if (row.usedAt) throw new ErroAuth('Este link já foi utilizado', 400)
  if (new Date(row.expiresAt).getTime() < Date.now()) {
    throw new ErroAuth('Link de confirmação expirado. Solicite um novo e-mail.', 400)
  }

  const { data: userData, error: userError } = await service.auth.admin.getUserById(row.userId)
  if (userError || !userData.user) throw new ErroAuth('Usuário não encontrado', 400)

  const { error: confirmError } = await service.auth.admin.updateUserById(row.userId, {
    email_confirm: true,
  })
  if (confirmError) throw new Error(confirmError.message)

  await service
    .from('ConfirmacaoEmail')
    .update({ usedAt: new Date().toISOString() })
    .eq('id', row.id)

  return { email: userData.user.email ?? '' }
}

export async function reenviarConfirmacao(email: string) {
  const service = createServiceClient()
  const normalizado = email.trim().toLowerCase()
  if (!normalizado) throw new ErroAuth('E-mail obrigatório', 400)

  const { data: cliente } = await service
    .from('Cliente')
    .select('authUserId, nome, email')
    .eq('email', normalizado)
    .not('authUserId', 'is', null)
    .maybeSingle()

  // Resposta genérica para não vazar existência de contas
  if (!cliente?.authUserId) return

  const { data: userData, error } = await service.auth.admin.getUserById(cliente.authUserId)
  if (error || !userData.user) return

  if (userData.user.email_confirmed_at) {
    throw new ErroAuth('Este e-mail já está confirmado. Faça login.', 400)
  }

  await criarEEnviarConfirmacao({
    userId: userData.user.id,
    email: userData.user.email ?? cliente.email ?? normalizado,
    nome: cliente.nome ?? '',
  })
}
