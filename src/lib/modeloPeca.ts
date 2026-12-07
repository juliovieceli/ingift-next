import type { SupabaseClient } from '@supabase/supabase-js'

import {
  composicaoParaPeca,
  configDeImpressora,
  pecaParaComposicao,
  type ComposicaoLinha,
  type ConfigOperacional,
  type ParamsMargemItem,
  type PecaCalculo,
} from '@/lib/calculadora'
import { precoFilamentoPorKg } from '@/lib/estoque'
import type {
  ImpressoraConfiguracao,
  ModeloPeca,
  ModeloPecaComposicao,
  Material,
} from '@/tipos/database'

export type ModeloPecaComComposicao = ModeloPeca & {
  ModeloPecaComposicao?: ModeloPecaComposicao[]
}

export type SalvarModeloPecaInput = {
  nome: string
  peca: PecaCalculo
  config: ConfigOperacional
  params: ParamsMargemItem
  configuracaoImpressoraId?: string | null
  urlModelo?: string | null
  urlsImagem?: string[]
}

export type TipoDivergenciaPreco =
  | 'filamento'
  | 'insumo'
  | 'impressora'
  | 'margem'
  | 'material_ausente'

export interface DivergenciaPreco {
  tipo: TipoDivergenciaPreco
  descricao: string
  campo?: string
  materialId?: string
  valorModelo: number
  valorAtual: number
}

export type EscolhaPrecosModelo = 'atuais' | 'modelo'

const TOLERANCIA = 0.0001

function aprox(a: number, b: number, tolerancia = TOLERANCIA) {
  return Math.abs(Number(a) - b) < tolerancia
}

function configDeModelo(modelo: ModeloPeca): ConfigOperacional {
  return {
    consumoKwh: Number(modelo.consumoKwh),
    precoKwh: Number(modelo.precoKwh),
    valorMaquina: Number(modelo.valorMaquina),
    vidaUtilHoras: Number(modelo.vidaUtilHoras),
    margemMultiplicador: Number(modelo.margemMultiplicador),
    taxaFalha: Number(modelo.taxaFalha),
    taxaMarketplace: Number(modelo.taxaMarketplace),
  }
}

function paramsDeModelo(modelo: ModeloPeca): ParamsMargemItem {
  return {
    taxaFalha: Number(modelo.taxaFalha),
    margemMultiplicador: Number(modelo.margemMultiplicador),
    taxaMarketplace: Number(modelo.taxaMarketplace),
    taxaGatewayPercentual: Number(modelo.taxaGatewayPercentual ?? 0),
    taxaGatewayFixa: Number(modelo.taxaGatewayFixa ?? 0),
    adicional: Number(modelo.adicional),
    desconto: Number(modelo.desconto),
  }
}

function composicaoDeModelo(modelo: ModeloPecaComComposicao): ComposicaoLinha[] {
  const comp = [...(modelo.ModeloPecaComposicao ?? [])].sort((a, b) => a.ordem - b.ordem)
  return comp.map((c) => ({
    materialId: c.materialId,
    categoria: c.categoria,
    descricao: c.descricao ?? undefined,
    tipo: c.tipo ?? undefined,
    cor: c.cor ?? undefined,
    quantidade: Number(c.quantidade),
    unidadeMedida: c.unidadeMedida,
    custoUnitario: Number(c.custoUnitario),
    pesoG: c.pesoG != null ? Number(c.pesoG) : undefined,
  }))
}

export function modeloParaPeca(modelo: ModeloPecaComComposicao): {
  peca: PecaCalculo
  config: ConfigOperacional
  params: ParamsMargemItem
  configuracaoImpressoraId: string | null
} {
  const composicao = composicaoDeModelo(modelo)
  const peca = composicaoParaPeca(
    modelo.nomePeca,
    modelo.tempoHoras,
    modelo.tempoMinutos,
    modelo.quantidade,
    modelo.observacoes ?? '',
    composicao,
  )
  return {
    peca,
    config: configDeModelo(modelo),
    params: paramsDeModelo(modelo),
    configuracaoImpressoraId: modelo.configuracaoImpressoraId,
  }
}

const CAMPOS_IMPRESSORA: { campo: keyof ConfigOperacional; rotulo: string }[] = [
  { campo: 'consumoKwh', rotulo: 'Consumo kWh' },
  { campo: 'precoKwh', rotulo: 'Preço kWh' },
  { campo: 'valorMaquina', rotulo: 'Valor máquina' },
  { campo: 'vidaUtilHoras', rotulo: 'Vida útil (h)' },
]

const CAMPOS_MARGEM: { campo: 'taxaFalha' | 'margemMultiplicador' | 'taxaMarketplace'; rotulo: string }[] = [
  { campo: 'taxaFalha', rotulo: 'Taxa de falha' },
  { campo: 'margemMultiplicador', rotulo: 'Margem (×)' },
  { campo: 'taxaMarketplace', rotulo: 'Taxa marketplace' },
]

export function compararModeloComPrecosAtuais(
  modelo: ModeloPecaComComposicao,
  materiais: Material[],
  impressoraAtual?: ImpressoraConfiguracao | null,
): DivergenciaPreco[] {
  const divergencias: DivergenciaPreco[] = []
  const mapaMateriais = new Map(materiais.map((m) => [m.id, m]))
  const composicao = composicaoDeModelo(modelo)

  for (const linha of composicao) {
    const mat = mapaMateriais.get(linha.materialId)
    if (!mat || !mat.ativo) {
      divergencias.push({
        tipo: 'material_ausente',
        descricao: linha.descricao ?? linha.tipo ?? 'Material',
        materialId: linha.materialId,
        valorModelo: linha.custoUnitario,
        valorAtual: 0,
      })
      continue
    }

    const custoAtual =
      linha.categoria === 'filamento'
        ? Number(mat.custoMedioUnitario)
        : Number(mat.custoMedioUnitario)

    if (!aprox(linha.custoUnitario, custoAtual)) {
      divergencias.push({
        tipo: linha.categoria === 'filamento' ? 'filamento' : 'insumo',
        descricao: mat.nome,
        materialId: linha.materialId,
        valorModelo: linha.custoUnitario,
        valorAtual: custoAtual,
      })
    }
  }

  if (impressoraAtual) {
    const configModelo = configDeModelo(modelo)
    const configAtual = configDeImpressora(impressoraAtual)

    for (const { campo, rotulo } of CAMPOS_IMPRESSORA) {
      if (!aprox(configModelo[campo], configAtual[campo])) {
        divergencias.push({
          tipo: 'impressora',
          descricao: rotulo,
          campo,
          valorModelo: configModelo[campo],
          valorAtual: configAtual[campo],
        })
      }
    }

    const paramsModelo = paramsDeModelo(modelo)
    const paramsAtual = {
      taxaFalha: configAtual.taxaFalha,
      margemMultiplicador: configAtual.margemMultiplicador,
      taxaMarketplace: configAtual.taxaMarketplace,
    }

    for (const { campo, rotulo } of CAMPOS_MARGEM) {
      if (!aprox(paramsModelo[campo], paramsAtual[campo])) {
        divergencias.push({
          tipo: 'margem',
          descricao: rotulo,
          campo,
          valorModelo: paramsModelo[campo],
          valorAtual: paramsAtual[campo],
        })
      }
    }
  }

  return divergencias
}

export function aplicarModeloComEscolha(
  modelo: ModeloPecaComComposicao,
  escolha: EscolhaPrecosModelo,
  materiais: Material[],
  impressoraAtual?: ImpressoraConfiguracao | null,
): { peca: PecaCalculo; config: ConfigOperacional; params: ParamsMargemItem } {
  const base = modeloParaPeca(modelo)

  if (escolha === 'modelo') {
    return { peca: base.peca, config: base.config, params: base.params }
  }

  const mapaMateriais = new Map(materiais.map((m) => [m.id, m]))
  const peca: PecaCalculo = {
    ...base.peca,
    filamentos: base.peca.filamentos.map((f) => {
      const mat = mapaMateriais.get(f.materialId)
      return {
        ...f,
        precoPorKg: mat ? precoFilamentoPorKg(mat) : f.precoPorKg,
      }
    }),
    insumos: (base.peca.insumos ?? []).map((i) => {
      const mat = mapaMateriais.get(i.materialId)
      return {
        ...i,
        custoUnitario: mat ? Number(mat.custoMedioUnitario) : i.custoUnitario,
      }
    }),
  }

  const config = impressoraAtual ? configDeImpressora(impressoraAtual) : base.config
  const params: ParamsMargemItem = {
    taxaFalha: config.taxaFalha,
    margemMultiplicador: config.margemMultiplicador,
    taxaMarketplace: config.taxaMarketplace,
    taxaGatewayPercentual: base.params.taxaGatewayPercentual,
    taxaGatewayFixa: base.params.taxaGatewayFixa,
    adicional: base.params.adicional,
    desconto: base.params.desconto,
  }

  return { peca, config, params }
}

async function salvarComposicaoModelo(
  supabase: SupabaseClient,
  modeloId: string,
  composicao: ComposicaoLinha[],
) {
  await supabase.from('ModeloPecaComposicao').delete().eq('modeloId', modeloId)
  for (const [ordem, linha] of composicao.entries()) {
    const { error } = await supabase.from('ModeloPecaComposicao').insert({
      modeloId: modeloId,
      materialId: linha.materialId,
      categoria: linha.categoria,
      descricao: linha.descricao ?? linha.tipo ?? null,
      tipo: linha.tipo ?? null,
      cor: linha.cor ?? null,
      quantidade: linha.quantidade,
      unidadeMedida: linha.unidadeMedida,
      custoUnitario: linha.custoUnitario,
      pesoG: linha.pesoG ?? null,
      ordem,
    })
    if (error) throw error
  }
}

function rowModelo(input: SalvarModeloPecaInput) {
  const { nome, peca, config, params } = input
  const row: Record<string, unknown> = {
    nome: nome.trim(),
    nomePeca: peca.nomePeca,
    tempoHoras: peca.tempoHoras,
    tempoMinutos: peca.tempoMinutos,
    quantidade: peca.quantidade,
    observacoes: peca.observacoes || null,
    configuracaoImpressoraId: input.configuracaoImpressoraId ?? null,
    consumoKwh: config.consumoKwh,
    precoKwh: config.precoKwh,
    valorMaquina: config.valorMaquina,
    vidaUtilHoras: config.vidaUtilHoras,
    taxaFalha: params.taxaFalha,
    margemMultiplicador: params.margemMultiplicador,
    taxaMarketplace: params.taxaMarketplace,
    taxaGatewayPercentual: params.taxaGatewayPercentual,
    taxaGatewayFixa: params.taxaGatewayFixa,
    adicional: params.adicional,
    desconto: params.desconto,
    ativo: true,
  }
  if (input.urlModelo !== undefined) {
    row.urlModelo = input.urlModelo?.trim() || null
  }
  if (input.urlsImagem !== undefined) {
    row.urlsImagem = input.urlsImagem.filter(Boolean)
  }
  return row
}

export async function listarModelosPeca(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('ModeloPeca')
    .select('*, ModeloPecaComposicao(*)')
    .eq('ativo', true)
    .order('favorito', { ascending: false })
    .order('nome')
  if (error) throw error
  return (data ?? []) as ModeloPecaComComposicao[]
}

export async function salvarModeloDePeca(supabase: SupabaseClient, input: SalvarModeloPecaInput) {
  const composicao = pecaParaComposicao(input.peca)
  const { data, error } = await supabase
    .from('ModeloPeca')
    .insert(rowModelo(input))
    .select('id')
    .single()
  if (error || !data) throw error ?? new Error('Falha ao salvar modelo')
  await salvarComposicaoModelo(supabase, data.id, composicao)
  return data.id
}

export async function atualizarModeloDePeca(
  supabase: SupabaseClient,
  id: string,
  input: SalvarModeloPecaInput,
) {
  if (!input.nome.trim()) throw new Error('Informe o nome do modelo')
  const composicao = pecaParaComposicao(input.peca)
  const { error } = await supabase.from('ModeloPeca').update(rowModelo(input)).eq('id', id)
  if (error) throw error
  await salvarComposicaoModelo(supabase, id, composicao)
  return id
}

export async function renomearModelo(supabase: SupabaseClient, id: string, nome: string) {
  const { error } = await supabase
    .from('ModeloPeca')
    .update({ nome: nome.trim() })
    .eq('id', id)
  if (error) throw error
}

export type AtualizarModeloPecaInput = {
  nome?: string
  observacoes?: string | null
  urlModelo?: string | null
  urlsImagem?: string[]
}

export async function atualizarMetadadosModelo(
  supabase: SupabaseClient,
  id: string,
  input: AtualizarModeloPecaInput,
) {
  const patch: Record<string, unknown> = {}
  if (typeof input.nome === 'string') {
    const nome = input.nome.trim()
    if (!nome) throw new Error('Informe o nome')
    patch.nome = nome
  }
  if (input.observacoes !== undefined) {
    patch.observacoes = input.observacoes?.trim() || null
  }
  if (input.urlModelo !== undefined) {
    const url = input.urlModelo?.trim() || null
    patch.urlModelo = url
  }
  if (input.urlsImagem !== undefined) {
    patch.urlsImagem = input.urlsImagem.filter(Boolean)
  }
  if (Object.keys(patch).length === 0) throw new Error('Nada para atualizar')

  const { error } = await supabase.from('ModeloPeca').update(patch).eq('id', id)
  if (error) throw error
}

export async function excluirModelo(supabase: SupabaseClient, id: string) {
  const { error } = await supabase
    .from('ModeloPeca')
    .update({ ativo: false })
    .eq('id', id)
  if (error) throw error
}

export async function definirFavoritoModelo(
  supabase: SupabaseClient,
  id: string,
  favorito: boolean,
) {
  const { error } = await supabase.from('ModeloPeca').update({ favorito }).eq('id', id)
  if (error) throw error
}

export function contarComposicao(modelo: ModeloPecaComComposicao) {
  const comp = modelo.ModeloPecaComposicao ?? []
  const filamentos = comp.filter((c) => c.categoria === 'filamento').length
  const insumos = comp.filter((c) => c.categoria !== 'filamento').length
  return { filamentos, insumos, total: comp.length }
}