import { createClient } from '@/server/supabase/server'
import { createServiceClient } from '@/server/supabase/service'

export type UsuarioAdminResumo = {
  id: string
  nomeCompleto: string
  email: string | null
  papel: string
  ativo: boolean
}

export async function listarUsuariosAdmin(): Promise<UsuarioAdminResumo[]> {
  const supabase = await createClient()
  const service = createServiceClient()

  const { data: perfis, error } = await supabase
    .from('Perfil')
    .select('id, nomeCompleto, papel, ativo')
    .order('nomeCompleto')
  if (error) throw error

  const { data: authData, error: authErr } = await service.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  })
  if (authErr) throw authErr

  const emailPorId = new Map<string, string>()
  for (const u of authData.users) {
    if (u.email) emailPorId.set(u.id, u.email)
  }

  return (perfis ?? []).map((p) => ({
    id: p.id,
    nomeCompleto: p.nomeCompleto,
    email: emailPorId.get(p.id) ?? null,
    papel: p.papel,
    ativo: p.ativo,
  }))
}

/** Promove um usuário existente a admin ativo. Só chamável por admin ativo. */
export async function promoverUsuarioAAdmin(email: string) {
  const emailNorm = email.trim().toLowerCase()
  if (!emailNorm) throw new Error('Informe o e-mail')

  const service = createServiceClient()
  const { data: authData, error: authErr } = await service.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  })
  if (authErr) throw authErr

  const user = authData.users.find((u) => u.email?.toLowerCase() === emailNorm)
  if (!user) throw new Error('Usuário não encontrado. A pessoa precisa ter se cadastrado antes.')

  const { data: perfil, error: perfilErr } = await service
    .from('Perfil')
    .select('id, papel, ativo')
    .eq('id', user.id)
    .maybeSingle()
  if (perfilErr) throw perfilErr
  if (!perfil) throw new Error('Perfil não encontrado para este usuário')

  if (perfil.papel === 'admin' && perfil.ativo) {
    return { id: perfil.id, jaEraAdmin: true }
  }

  const { error: updErr } = await service
    .from('Perfil')
    .update({ papel: 'admin', ativo: true })
    .eq('id', user.id)
  if (updErr) throw updErr

  return { id: user.id, jaEraAdmin: false }
}
