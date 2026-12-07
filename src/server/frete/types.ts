export interface ItemCarrinhoFrete {
  portfolioItemId: string
  quantidade: number
  pesoG: number
}

export interface PacoteCotacao {
  comprimentoCm: number
  larguraCm: number
  alturaCm: number
  pesoG: number
}

export interface OpcaoFrete {
  id: string
  company: string
  name: string
  price: number
  deliveryTime: number
  raw?: Record<string, unknown>
}

export interface CotacaoFreteResultado {
  pacote: PacoteCotacao
  opcoes: OpcaoFrete[]
}

export interface FreteSelecionado {
  id: string
  company: string
  name: string
  price: number
  delivery_time: number
}
