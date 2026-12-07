import type { ProvedorFrete } from './provedor'
import { SuperFreteGateway } from './superfrete/superfrete-gateway'

export function obterProvedorFrete(): ProvedorFrete {
  const codigo = process.env.FRETE_PROVIDER ?? 'superfrete'
  if (codigo === 'superfrete') return new SuperFreteGateway()
  throw new Error(`Provedor de frete não suportado: ${codigo}`)
}
