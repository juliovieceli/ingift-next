import type { CotacaoFreteResultado, ItemCarrinhoFrete, PacoteCotacao } from './types'

export type EnderecoFrete = {
  name: string
  address: string
  complement?: string
  number?: string
  district: string
  city: string
  state_abbr: string
  postal_code: string
  email?: string | null
  phone?: string
  document?: string
}

export type ProdutoEnvioFrete = {
  name: string
  quantity: number
  unitary_value: number
}

export type CriarEnvioInput = {
  serviceId: number
  from: EnderecoFrete
  to: EnderecoFrete
  products: ProdutoEnvioFrete[]
  volumes: PacoteCotacao
  insuranceValue?: number
  tag?: string
  platformUrl?: string
  /** true = declaração de conteúdo (sem NF); false exige invoice */
  nonCommercial?: boolean
  invoiceKey?: string
  invoiceNumber?: string
}

export type EnvioCriado = {
  providerEnvioId: string
  price?: number
  status?: string
}

export type EtiquetaEmitida = {
  providerEnvioId: string
  codigoRastreio?: string
  urlEtiqueta?: string
  price?: number
}

export interface ProvedorFrete {
  readonly codigo: string
  cotar(input: {
    cepOrigem: string
    cepDestino: string
    itens: ItemCarrinhoFrete[]
    pacote: {
      comprimentoCm: number
      larguraCm: number
      alturaCm: number
      pesoMinimoG: number
    }
  }): Promise<CotacaoFreteResultado>
  criarEnvio(input: CriarEnvioInput): Promise<EnvioCriado>
  emitirEtiqueta(providerEnvioId: string): Promise<EtiquetaEmitida>
}
