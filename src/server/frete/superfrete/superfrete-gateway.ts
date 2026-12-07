import { calcularPacoteFixo } from '../empacotador/pacote-fixo'
import type {
  CriarEnvioInput,
  EnvioCriado,
  EtiquetaEmitida,
  ProvedorFrete,
} from '../provedor'
import type { CotacaoFreteResultado, OpcaoFrete } from '../types'
import {
  superfreteCheckout,
  superfreteCotar,
  superfreteCriarCarrinho,
  superfretePrint,
} from './superfrete-client'

function limparCep(cep: string) {
  return cep.replace(/\D/g, '')
}

function mapOpcoes(raw: unknown): OpcaoFrete[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      const o = item as Record<string, unknown>
      const price = Number(o.price ?? o.cost ?? 0)
      const id = String(o.id ?? o.service ?? '')
      if (!id || !Number.isFinite(price)) return null
      return {
        id,
        company: String(
          (o.company as { name?: string } | undefined)?.name ??
            o.company ??
            o.carrier ??
            'Transportadora'
        ),
        name: String(o.name ?? o.service_name ?? id),
        price,
        deliveryTime: Number(o.delivery_time ?? o.deliveryTime ?? 0),
        raw: o,
      } satisfies OpcaoFrete
    })
    .filter(Boolean) as OpcaoFrete[]
}

export class SuperFreteGateway implements ProvedorFrete {
  readonly codigo = 'superfrete'

  async cotar(input: Parameters<ProvedorFrete['cotar']>[0]): Promise<CotacaoFreteResultado> {
    const pacote = calcularPacoteFixo(input.itens, {
      comprimentoCm: input.pacote.comprimentoCm,
      larguraCm: input.pacote.larguraCm,
      alturaCm: input.pacote.alturaCm,
      pesoMinimoG: input.pacote.pesoMinimoG,
    })

    const payload = {
      from: { postal_code: limparCep(input.cepOrigem) },
      to: { postal_code: limparCep(input.cepDestino) },
      services: '1,2,17',
      options: {
        own_hand: false,
        receipt: false,
        insurance_value: 0,
        use_insurance_value: false,
      },
      package: {
        height: pacote.alturaCm,
        width: pacote.larguraCm,
        length: pacote.comprimentoCm,
        weight: pacote.pesoG / 1000,
      },
    }

    const raw = await superfreteCotar(payload)
    const opcoes = mapOpcoes(raw)

    return { pacote, opcoes }
  }

  async criarEnvio(input: CriarEnvioInput): Promise<EnvioCriado> {
    const nonCommercial = input.nonCommercial !== false
    const payload: Record<string, unknown> = {
      service: input.serviceId,
      from: {
        ...input.from,
        postal_code: limparCep(input.from.postal_code),
        number: input.from.number ?? '',
        complement: input.from.complement ?? '',
      },
      to: {
        ...input.to,
        postal_code: limparCep(input.to.postal_code),
        number: input.to.number ?? '',
        complement: input.to.complement ?? '',
        email: input.to.email ?? null,
      },
      products: input.products.map((p) => ({
        name: p.name,
        quantity: p.quantity,
        unitary_value: p.unitary_value,
      })),
      volumes: {
        height: input.volumes.alturaCm,
        width: input.volumes.larguraCm,
        length: input.volumes.comprimentoCm,
        weight: input.volumes.pesoG / 1000,
      },
      options: {
        own_hand: false,
        receipt: false,
        insurance_value: input.insuranceValue ?? null,
        non_commercial: nonCommercial,
        ...(nonCommercial
          ? {}
          : {
              invoice: {
                number: input.invoiceNumber ?? '',
                key: input.invoiceKey ?? '',
              },
            }),
        tags: input.tag
          ? [{ tag: input.tag, url: input.platformUrl ?? '' }]
          : undefined,
      },
      platform: 'InGift',
    }

    const res = await superfreteCriarCarrinho(payload)
    if (!res?.id) throw new Error('SuperFrete não retornou id do envio')
    return {
      providerEnvioId: String(res.id),
      price: res.price != null ? Number(res.price) : undefined,
      status: res.status,
    }
  }

  async emitirEtiqueta(providerEnvioId: string): Promise<EtiquetaEmitida> {
    const checkout = await superfreteCheckout([providerEnvioId])
    const order = checkout.purchase?.orders?.find((o) => o.id === providerEnvioId)
      ?? checkout.purchase?.orders?.[0]

    let urlEtiqueta = order?.print?.url
    if (!urlEtiqueta) {
      try {
        const print = await superfretePrint([providerEnvioId])
        urlEtiqueta = print.url
      } catch {
        // print opcional se checkout já trouxe URL
      }
    }

    return {
      providerEnvioId,
      codigoRastreio: order?.tracking,
      urlEtiqueta,
      price: order?.price != null ? Number(order.price) : undefined,
    }
  }
}
