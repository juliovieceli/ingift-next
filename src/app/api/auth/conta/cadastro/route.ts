import { ok, tratarErro } from '@/server/api-response'
import { ErroAuth } from '@/server/auth'
import { createServiceClient } from '@/server/supabase/service'
import { criarEEnviarConfirmacao } from '@/server/services/confirmacaoEmail'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { email, senha, nome, documento, telefone, enderecoEntrega } = body as {
      email?: string
      senha?: string
      nome?: string
      documento?: string
      telefone?: string
      enderecoEntrega?: Record<string, string>
    }

    if (!email?.trim() || !senha || !nome?.trim()) {
      throw new ErroAuth('Nome, e-mail e senha são obrigatórios', 400)
    }

    const service = createServiceClient()
    const { data: authData, error: authError } = await service.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password: senha,
      email_confirm: false,
      user_metadata: {
        nome: nome.trim(),
        papel: 'cliente',
        documento: documento ?? '',
        telefone: telefone ?? '',
        enderecoEntrega: enderecoEntrega ?? {},
      },
    })
    if (authError) {
      const msg = authError.message.toLowerCase()
      if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
        throw new ErroAuth('Já existe uma conta com este e-mail', 400)
      }
      throw new ErroAuth(authError.message, 400)
    }

    const userId = authData.user.id
    await service.from('Perfil').upsert({
      id: userId,
      nomeCompleto: nome.trim(),
      papel: 'cliente',
      ativo: true,
    })

    const { data: clienteExistente } = await service
      .from('Cliente')
      .select('id')
      .eq('authUserId', userId)
      .maybeSingle()

    if (clienteExistente) {
      await service
        .from('Cliente')
        .update({
          nome: nome.trim(),
          email: email.trim().toLowerCase(),
          documento: documento ?? null,
          telefone: telefone ?? null,
          enderecoEntrega: enderecoEntrega ?? {},
          ativo: true,
        })
        .eq('id', clienteExistente.id)
    } else {
      await service.from('Cliente').insert({
        nome: nome.trim(),
        email: email.trim().toLowerCase(),
        documento: documento ?? null,
        telefone: telefone ?? null,
        authUserId: userId,
        enderecoEntrega: enderecoEntrega ?? {},
        ativo: true,
      })
    }

    await criarEEnviarConfirmacao({
      userId,
      email: email.trim().toLowerCase(),
      nome: nome.trim(),
    })

    return ok({ ok: true, precisaConfirmarEmail: true })
  } catch (e) {
    return tratarErro(e)
  }
}
