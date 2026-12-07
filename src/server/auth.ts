import type { User } from '@supabase/supabase-js'
import { createClient } from '@/server/supabase/server'
import type { Perfil } from '@/tipos/database'

export interface SessaoUsuario {
  user: User
  perfil: Perfil
}

export async function obterSessao(): Promise<SessaoUsuario | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: perfil } = await supabase
    .from('Perfil')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!perfil) return null
  return { user, perfil: perfil as Perfil }
}

export async function exigirAdmin(): Promise<SessaoUsuario> {
  const sessao = await obterSessao()
  if (!sessao || sessao.perfil.papel !== 'admin' || !sessao.perfil.ativo) {
    throw new ErroAuth('Não autorizado', 401)
  }
  return sessao
}

export async function exigirCliente(): Promise<SessaoUsuario> {
  const sessao = await obterSessao()
  if (!sessao || !sessao.perfil.ativo) {
    throw new ErroAuth('Login obrigatório', 401)
  }
  if (sessao.perfil.papel !== 'cliente' && sessao.perfil.papel !== 'admin') {
    throw new ErroAuth('Acesso negado', 403)
  }
  return sessao
}

export class ErroAuth extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
    this.name = 'ErroAuth'
  }
}
