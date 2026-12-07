import { createClient } from '@/server/supabase/server'

export type Cor = {
  id: string
  nome: string
  hex: string
  ativo: boolean
  ordem: number
}

export async function listarCores(incluirInativas = false) {
  const supabase = await createClient()
  let q = supabase.from('Cor').select('*').order('ordem').order('nome')
  if (!incluirInativas) q = q.eq('ativo', true)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as Cor[]
}

export async function salvarCor(id: string | null, payload: Partial<Cor>) {
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('Cor').update(payload).eq('id', id)
    if (error) throw error
    return id
  }
  const { data, error } = await supabase.from('Cor').insert(payload).select('id').single()
  if (error) throw error
  return data.id as string
}

export async function excluirCor(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('Cor').delete().eq('id', id)
  if (error) throw error
}
