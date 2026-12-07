/** Gross-up de taxa de gateway: preço cobrado para receber `liquido` após % + fixa. */

export type ParamsTaxaGateway = {
  percentual: number
  taxaFixa: number
}

export type ResultadoGrossUpGateway = {
  liquido: number
  percentual: number
  taxaFixa: number
  precoComGateway: number
  taxaGatewayValor: number
}

export function arredondarMoeda(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100
}

export function normalizarPercentualGateway(percentual: number): number {
  if (!Number.isFinite(percentual) || percentual < 0) return 0
  return Math.min(percentual, 0.949999)
}

/**
 * Calcula o preço a cobrar para que, após percentual + taxa fixa, reste `liquido`.
 * taxa = preco * percentual + taxaFixa  ⇒  preco = (liquido + taxaFixa) / (1 - percentual)
 */
export function grossUpGateway(
  liquido: number,
  params: ParamsTaxaGateway,
): ResultadoGrossUpGateway {
  const base = Number.isFinite(liquido) ? Math.max(0, liquido) : 0
  const percentual = normalizarPercentualGateway(params.percentual)
  const taxaFixa = Number.isFinite(params.taxaFixa) ? Math.max(0, params.taxaFixa) : 0

  if (percentual <= 0 && taxaFixa <= 0) {
    return {
      liquido: arredondarMoeda(base),
      percentual: 0,
      taxaFixa: 0,
      precoComGateway: arredondarMoeda(base),
      taxaGatewayValor: 0,
    }
  }

  const precoComGateway = arredondarMoeda((base + taxaFixa) / (1 - percentual))
  const taxaGatewayValor = arredondarMoeda(precoComGateway - base)

  return {
    liquido: arredondarMoeda(base),
    percentual,
    taxaFixa: arredondarMoeda(taxaFixa),
    precoComGateway,
    taxaGatewayValor,
  }
}
