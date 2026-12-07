import { createClient } from '@/server/supabase/server'
import { obterProvedorFrete } from '@/server/frete/registry'
import type { EnderecoFrete } from '@/server/frete/provedor'
import type { PacoteCotacao } from '@/server/frete/types'

function soDigitos(v: string | null | undefined) {
  return String(v ?? '').replace(/\D/g, '')
}

function exigir(v: string | null | undefined, rotulo: string) {
  const s = String(v ?? '').trim()
  if (!s) throw new Error(`${rotulo} não configurado`)
  return s
}

function mapEnderecoCliente(
  endereco: Record<string, unknown> | null | undefined,
  cliente: {
    nome?: string | null
    email?: string | null
    telefone?: string | null
    documento?: string | null
  }
): EnderecoFrete {
  const e = endereco ?? {}
  const nome = exigir(String(cliente.nome ?? e.nome ?? ''), 'Nome do destinatário')
  const partes = nome.trim().split(/\s+/)
  const name = partes.length < 2 ? `Cliente ${nome}` : nome

  return {
    name: name.slice(0, 50),
    address: exigir(String(e.logradouro ?? e.address ?? ''), 'Logradouro do destinatário').slice(
      0,
      50
    ),
    number: String(e.numero ?? e.number ?? ''),
    complement: String(e.complemento ?? e.complement ?? '').slice(0, 20),
    district: (String(e.bairro ?? e.district ?? '').trim() || 'NA').slice(0, 50),
    city: exigir(String(e.cidade ?? e.city ?? ''), 'Cidade do destinatário').slice(0, 50),
    state_abbr: exigir(String(e.uf ?? e.state_abbr ?? ''), 'UF do destinatário')
      .toUpperCase()
      .slice(0, 2),
    postal_code: soDigitos(String(e.cep ?? e.postal_code ?? '')),
    email: cliente.email ?? null,
    phone: soDigitos(cliente.telefone).slice(0, 11),
    document: soDigitos(cliente.documento),
  }
}

function mapRemetente(cfg: Record<string, unknown>): EnderecoFrete {
  const nome = exigir(String(cfg.freteRemetenteNome ?? ''), 'Nome do remetente (Configurações)')
  const partes = nome.trim().split(/\s+/)
  const name = partes.length < 2 ? `Loja ${nome}` : nome

  return {
    name: name.slice(0, 50),
    address: exigir(
      String(cfg.freteRemetenteLogradouro ?? ''),
      'Logradouro do remetente (Configurações)'
    ).slice(0, 50),
    number: String(cfg.freteRemetenteNumero ?? ''),
    complement: String(cfg.freteRemetenteComplemento ?? '').slice(0, 20),
    district: (String(cfg.freteRemetenteBairro ?? '').trim() || 'NA').slice(0, 60),
    city: exigir(String(cfg.freteRemetenteCidade ?? ''), 'Cidade do remetente').slice(0, 50),
    state_abbr: exigir(String(cfg.freteRemetenteUf ?? ''), 'UF do remetente')
      .toUpperCase()
      .slice(0, 2),
    postal_code: soDigitos(String(cfg.cepOrigem ?? '')),
    email: String(cfg.freteRemetenteEmail ?? '') || null,
    phone: soDigitos(String(cfg.freteRemetenteTelefone ?? '')).slice(0, 11),
    document: soDigitos(String(cfg.freteRemetenteDocumento ?? '')),
  }
}

/**
 * Emite etiqueta SuperFrete real (cart → checkout) para pedido em precisa_etiqueta.
 * Persiste providerEnvioId e avança status para pendente_envio.
 */
export async function emitirEtiquetaPedido(
  pedidoId: string,
  opts?: { invoiceKey?: string; invoiceNumber?: string; nonCommercial?: boolean }
) {
  const supabase = await createClient()

  const { data: pedido, error: pedErr } = await supabase
    .from('PedidoVenda')
    .select(
      `
      id, numeroSequencial, precoTotal, valorFrete, enderecoEntrega, prePedidoId, statusPedidoVendaId,
      PedidoVendaStatus (codigo),
      Cliente (id, nome, email, telefone, documento),
      PedidoVendaItem (id, tipo, descricao, quantidade, precoUnitario, valorTotal, portfolioItemId)
    `
    )
    .eq('id', pedidoId)
    .single()
  if (pedErr) throw pedErr
  if (!pedido) throw new Error('Pedido não encontrado')

  const statusCodigo = (pedido.PedidoVendaStatus as { codigo?: string } | null)?.codigo
  if (statusCodigo !== 'precisa_etiqueta') {
    throw new Error(
      `Pedido deve estar em "Precisa de etiqueta" (atual: ${statusCodigo ?? '—'})`
    )
  }

  const { data: envio, error: envErr } = await supabase
    .from('PrePedidoEnvio')
    .select('*')
    .eq('pedidoVendaId', pedidoId)
    .maybeSingle()
  if (envErr) throw envErr
  if (!envio) {
    throw new Error('Envio do pré-pedido não encontrado. Pedido precisa ter origem loja com frete.')
  }
  if (envio.providerEnvioId && envio.status === 'etiqueta_emitida') {
    throw new Error('Etiqueta já emitida para este pedido')
  }

  const { data: cfg, error: cfgErr } = await supabase
    .from('SistemaConfiguracao')
    .select('*')
    .eq('id', 1)
    .single()
  if (cfgErr) throw cfgErr

  const from = mapRemetente(cfg as Record<string, unknown>)
  if (from.postal_code.length < 8) {
    throw new Error('CEP de origem inválido em Configurações')
  }

  const cliente = (pedido.Cliente ?? {}) as {
    nome?: string | null
    email?: string | null
    telefone?: string | null
    documento?: string | null
  }
  const to = mapEnderecoCliente(
    (pedido.enderecoEntrega ?? {}) as Record<string, unknown>,
    cliente
  )
  if (to.postal_code.length < 8) throw new Error('CEP do destinatário inválido')
  if (!to.document) throw new Error('Documento (CPF/CNPJ) do cliente é obrigatório para etiqueta')

  const serviceId = Number(envio.servicoCodigo)
  if (!Number.isFinite(serviceId) || serviceId <= 0) {
    throw new Error('Código do serviço de frete inválido no envio')
  }

  const itens = ((pedido.PedidoVendaItem ?? []) as Array<{
    tipo: string
    descricao: string
    quantidade: number
    precoUnitario: number
    valorTotal: number
  }>).filter((i) => i.tipo !== 'frete')

  const products =
    itens.length > 0
      ? itens.map((i) => ({
          name: String(i.descricao).slice(0, 100),
          quantity: Number(i.quantidade) || 1,
          unitary_value: Number(i.precoUnitario) || Number(i.valorTotal) || 1,
        }))
      : [{ name: `Pedido #${pedido.numeroSequencial}`, quantity: 1, unitary_value: 1 }]

  const volumes: PacoteCotacao = {
    comprimentoCm: Number(cfg.pacotePadraoComprimentoCm ?? 25),
    larguraCm: Number(cfg.pacotePadraoLarguraCm ?? 19),
    alturaCm: Number(cfg.pacotePadraoAlturaCm ?? 5),
    pesoG: Number(cfg.pacotePadraoPesoMinimoG ?? 300),
  }

  const meta = (envio.metadata ?? {}) as Record<string, unknown>
  const pacoteMeta = meta.pacote as PacoteCotacao | undefined
  if (pacoteMeta?.pesoG) {
    volumes.pesoG = Number(pacoteMeta.pesoG)
    volumes.alturaCm = Number(pacoteMeta.alturaCm ?? volumes.alturaCm)
    volumes.larguraCm = Number(pacoteMeta.larguraCm ?? volumes.larguraCm)
    volumes.comprimentoCm = Number(pacoteMeta.comprimentoCm ?? volumes.comprimentoCm)
  }

  const subtotalProdutos = products.reduce((s, p) => s + p.unitary_value * p.quantity, 0)
  const nonCommercial = opts?.nonCommercial !== false
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

  const provedor = obterProvedorFrete()
  const criado = await provedor.criarEnvio({
    serviceId,
    from,
    to,
    products,
    volumes,
    insuranceValue: subtotalProdutos > 0 ? subtotalProdutos : undefined,
    tag: `pedido-${pedido.numeroSequencial}`,
    platformUrl: `${siteUrl}/admin/pedidos/${pedidoId}`,
    nonCommercial,
    invoiceKey: opts?.invoiceKey,
    invoiceNumber: opts?.invoiceNumber,
  })

  const etiqueta = await provedor.emitirEtiqueta(criado.providerEnvioId)

  const metadataNovo = {
    ...meta,
    etiqueta: {
      url: etiqueta.urlEtiqueta,
      price: etiqueta.price ?? criado.price,
      emitidoEm: new Date().toISOString(),
    },
  }

  const { error: updEnvio } = await supabase
    .from('PrePedidoEnvio')
    .update({
      providerEnvioId: criado.providerEnvioId,
      codigoRastreio: etiqueta.codigoRastreio ?? null,
      status: 'etiqueta_emitida',
      cepOrigem: from.postal_code,
      metadata: metadataNovo,
      atualizadoEm: new Date().toISOString(),
    })
    .eq('id', envio.id)
  if (updEnvio) throw updEnvio

  await supabase.from('PrePedidoEnvioEvento').insert({
    prePedidoEnvioId: envio.id,
    origem: 'superfrete',
    tipo: 'etiqueta_emitida',
    descricao: 'Etiqueta emitida via API SuperFrete',
    payload: { criado, etiqueta },
  })

  const { data: statusPendente } = await supabase
    .from('PedidoVendaStatus')
    .select('id')
    .eq('codigo', 'pendente_envio')
    .single()
  if (!statusPendente) throw new Error('Status pendente_envio não encontrado (rode migration 057)')

  const { error: stErr } = await supabase.rpc('atualizarStatusPedidoVenda', {
    p_pedidoVendaId: pedidoId,
    p_statusId: statusPendente.id,
    p_observacoes: `Etiqueta SuperFrete ${criado.providerEnvioId}${
      etiqueta.codigoRastreio ? ` · rastreio ${etiqueta.codigoRastreio}` : ''
    }`,
  })
  if (stErr) throw stErr

  return {
    providerEnvioId: criado.providerEnvioId,
    codigoRastreio: etiqueta.codigoRastreio,
    urlEtiqueta: etiqueta.urlEtiqueta,
  }
}
