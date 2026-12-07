import { createClient } from '@/server/supabase/server'
import type { PortfolioGrupo, PortfolioItem, SecaoLanding } from '@/tipos/database'

export async function listarSecoes() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('SecaoLanding').select('*').order('ordem')
  if (error) throw error
  return (data ?? []) as SecaoLanding[]
}

export async function salvarSecao(id: string | null, payload: Partial<SecaoLanding>) {
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('SecaoLanding').update(payload).eq('id', id)
    if (error) throw error
  } else {
    const { error } = await supabase.from('SecaoLanding').insert(payload)
    if (error) throw error
  }
}

export async function excluirSecao(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('SecaoLanding').delete().eq('id', id)
  if (error) throw error
}

export async function listarPortfolioGrupos() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('PortfolioGrupo').select('*').order('ordem')
  if (error) throw error
  return (data ?? []) as PortfolioGrupo[]
}

export async function salvarPortfolioGrupo(id: string | null, payload: Partial<PortfolioGrupo>) {
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('PortfolioGrupo').update(payload).eq('id', id)
    if (error) throw error
  } else {
    const { error } = await supabase.from('PortfolioGrupo').insert(payload)
    if (error) throw error
  }
}

export async function excluirPortfolioGrupo(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('PortfolioGrupo').delete().eq('id', id)
  if (error) throw error
}

export async function listarPortfolioItens() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('PortfolioItem').select('*').order('ordem')
  if (error) throw error
  return (data ?? []) as PortfolioItem[]
}

export async function salvarPortfolioItem(id: string | null, payload: Partial<PortfolioItem>) {
  const supabase = await createClient()
  if (id) {
    const { error } = await supabase.from('PortfolioItem').update(payload).eq('id', id)
    if (error) throw error
    return id
  }

  const titulo = String(payload.titulo ?? 'produto')
  const base = titulo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  const slug = `${base || 'produto'}-${crypto.randomUUID().slice(0, 8)}`

  const { data, error } = await supabase
    .from('PortfolioItem')
    .insert({ ...payload, slug })
    .select('id')
    .single()
  if (error) throw error
  return data.id as string
}

export async function excluirPortfolioItem(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('PortfolioItem').delete().eq('id', id)
  if (error) throw error
}

export async function listarPortfolioItemGrupos() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('PortfolioItemGrupo').select('itemId, grupoId')
  if (error) throw error
  return data ?? []
}

export async function sincronizarGruposItem(itemId: string, grupoIds: string[]) {
  const supabase = await createClient()
  const { error: delErr } = await supabase.from('PortfolioItemGrupo').delete().eq('itemId', itemId)
  if (delErr) throw delErr
  if (grupoIds.length === 0) return
  const { error: insErr } = await supabase
    .from('PortfolioItemGrupo')
    .insert(grupoIds.map((grupoId) => ({ itemId, grupoId })))
  if (insErr) throw insErr
}
