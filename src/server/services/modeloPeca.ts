import { createClient } from '@/server/supabase/server'
import {
  atualizarMetadadosModelo,
  atualizarModeloDePeca,
  definirFavoritoModelo,
  excluirModelo,
  listarModelosPeca,
  renomearModelo,
  salvarModeloDePeca,
  type AtualizarModeloPecaInput,
  type SalvarModeloPecaInput,
} from '@/lib/modeloPeca'

export async function listarModelos() {
  const supabase = await createClient()
  return listarModelosPeca(supabase)
}

export async function salvarModelo(input: SalvarModeloPecaInput) {
  const supabase = await createClient()
  return salvarModeloDePeca(supabase, input)
}

export async function atualizarModeloCompleto(id: string, input: SalvarModeloPecaInput) {
  const supabase = await createClient()
  return atualizarModeloDePeca(supabase, id, input)
}

export async function renomearModeloPeca(id: string, nome: string) {
  const supabase = await createClient()
  return renomearModelo(supabase, id, nome)
}

export async function atualizarModeloPeca(id: string, input: AtualizarModeloPecaInput) {
  const supabase = await createClient()
  return atualizarMetadadosModelo(supabase, id, input)
}

export async function excluirModeloPeca(id: string) {
  const supabase = await createClient()
  return excluirModelo(supabase, id)
}

export async function favoritarModeloPeca(id: string, favorito: boolean) {
  const supabase = await createClient()
  return definirFavoritoModelo(supabase, id, favorito)
}
