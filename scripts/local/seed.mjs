/**
 * Dados de teste idempotentes em cima do Supabase local.
 * Usuários nascem pela API admin do Auth (o trigger cria Perfil/Cliente);
 * o admin de teste é promovido em seguida.
 */
import { createClient } from '@supabase/supabase-js'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const envFile = new URL('./.env.generated', import.meta.url)
const env = Object.fromEntries(
  fs
    .readFileSync(envFile, 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => {
      const i = l.indexOf('=')
      return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')]
    }),
)

const url = env.SUPABASE_URL || env.API_URL
const key = env.SUPABASE_SECRET_KEY || env.SERVICE_ROLE_KEY
if (!url || !key) {
  throw new Error('SUPABASE_URL e SUPABASE_SECRET_KEY ausentes em scripts/local/.env.generated')
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

export const CONTAS = {
  admin: { email: 'admin@ingift.test', senha: 'Admin123456', nome: 'Admin InGift' },
  cliente: { email: 'cliente@ingift.test', senha: 'Cliente123456', nome: 'Cliente Loja' },
}

const PRODUTO_ID = 'c1000000-0000-4000-8000-000000000010'
const SKU_ID = 'c1000000-0000-4000-8000-000000000011'
const COR_ID = 'c1000000-0000-4000-8000-000000000012'

async function garantirUsuario({ email, senha, nome }) {
  const criado = await supabase.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    user_metadata: { nome, full_name: nome },
  })
  if (!criado.error && criado.data.user) return criado.data.user

  const msg = criado.error?.message ?? ''
  if (!/already|registered|exists/i.test(msg)) throw criado.error

  const lista = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 })
  if (lista.error) throw lista.error
  const achado = lista.data.users.find((u) => u.email === email)
  if (!achado) throw new Error(`Usuário ${email} já existe mas não foi listado`)
  await supabase.auth.admin.updateUserById(achado.id, { password: senha, email_confirm: true })
  return achado
}

async function garantirPerfilECliente(user, { nome, email, papel }) {
  const { error: perfilErr } = await supabase.from('Perfil').upsert(
    { id: user.id, nomeCompleto: nome, papel, ativo: true },
    { onConflict: 'id' },
  )
  if (perfilErr) throw perfilErr

  const porAuth = await supabase.from('Cliente').select('id, nome, email').eq('authUserId', user.id).maybeSingle()
  if (porAuth.error) throw porAuth.error
  if (porAuth.data) return porAuth.data

  const porEmail = await supabase.from('Cliente').select('id, nome, email').eq('email', email).maybeSingle()
  if (porEmail.error) throw porEmail.error
  if (porEmail.data) {
    const { error } = await supabase.from('Cliente').update({ authUserId: user.id, nome }).eq('id', porEmail.data.id)
    if (error) throw error
    return { ...porEmail.data, nome }
  }

  const criado = await supabase
    .from('Cliente')
    .insert({ nome, email, authUserId: user.id, ativo: true, enderecoEntrega: {} })
    .select('id, nome, email')
    .single()
  if (criado.error) throw criado.error
  return criado.data
}

async function statusId(codigo) {
  const { data, error } = await supabase.from('PedidoVendaStatus').select('id').eq('codigo', codigo).single()
  if (error) throw error
  return data.id
}

async function main() {
  const admin = await garantirUsuario(CONTAS.admin)
  const clienteAuth = await garantirUsuario(CONTAS.cliente)
  await garantirPerfilECliente(admin, { ...CONTAS.admin, papel: 'admin' })
  const cliente = await garantirPerfilECliente(clienteAuth, { ...CONTAS.cliente, papel: 'cliente' })

  console.log('usuarios ok', cliente.id)
  const { error: corErr } = await supabase.from('Cor').upsert(
    { id: COR_ID, nome: 'Preto', hex: '#222222', ativo: true, ordem: 1 },
    { onConflict: 'id' },
  )
  if (corErr) throw corErr

  console.log('cor ok')
  const { error: prodErr } = await supabase.from('PortfolioItem').upsert(
    {
      id: PRODUTO_ID,
      titulo: 'Chaveiro InGift',
      descricao: 'Chaveiro de impressão 3D para o teste local.',
      urlsImagem: ['/marca/logo-placeholder.svg'],
      slug: 'chaveiro-ingift',
      preco: 49.9,
      precoModelo: 49.9,
      pesoG: 40,
      estoqueDisponivel: 20,
      disponivelVenda: true,
      publicado: true,
      destaque: true,
      ordem: 1,
    },
    { onConflict: 'id' },
  )
  if (prodErr) throw prodErr

  console.log('produto ok')
  const { error: skuErr } = await supabase.from('ProdutoSku').upsert(
    {
      id: SKU_ID,
      portfolioItemId: PRODUTO_ID,
      rotulo: 'Padrão',
      corId: COR_ID,
      precoVenda: 49.9,
      estoque: 20,
      reservado: 0,
      ativo: true,
      exigeTexto: false,
      ordem: 0,
    },
    { onConflict: 'id' },
  )
  if (skuErr) throw skuErr

  const { data: conta } = await supabase.from('FinanceiroContaCaixa').select('id').eq('nome', 'Caixa principal').maybeSingle()
  const { data: planos } = await supabase.from('FinanceiroPlanoConta').select('id, codigo')
  const porCodigo = Object.fromEntries((planos ?? []).map((p) => [p.codigo, p.id]))

  console.log('sku ok')
  const { error: cfgErr } = await supabase
    .from('SistemaConfiguracao')
    .update({
      cepOrigem: '01310100',
      pacotePadraoComprimentoCm: 16,
      pacotePadraoLarguraCm: 11,
      pacotePadraoAlturaCm: 4,
      pacotePadraoPesoMinimoG: 30,
      freteRemetenteNome: 'InGift Teste',
      freteRemetenteDocumento: '12345678901',
      freteRemetenteTelefone: '11999990000',
      freteRemetenteEmail: 'frete@ingift.test',
      freteRemetenteLogradouro: 'Av. Paulista',
      freteRemetenteNumero: '1000',
      freteRemetenteBairro: 'Bela Vista',
      freteRemetenteCidade: 'São Paulo',
      freteRemetenteUf: 'SP',
      pedidoFechamentoContaCaixaId: conta?.id ?? null,
      pedidoFechamentoPlanoReceitaId: porCodigo.receita_vendas ?? null,
      pedidoFechamentoPlanoDespesaTaxaId: porCodigo.despesa_frete_cliente ?? null,
    })
    .eq('id', 1)
  if (cfgErr) throw cfgErr

  const pedidos = [
    ['d1000000-0000-4000-8000-000000000001', 'orcamento', 'em_aberto', 120, 'Orçamento em aberto (seed)'],
    ['d1000000-0000-4000-8000-000000000002', 'pedido_venda', 'pago', 89.9, 'Pedido pago (seed)'],
    ['d1000000-0000-4000-8000-000000000003', 'pedido_venda', 'precisa_nf', 149.9, 'Pedido precisa de NF (seed)'],
    ['d1000000-0000-4000-8000-000000000004', 'pedido_venda', 'enviado', 59.9, 'Pedido enviado (seed)'],
    ['d1000000-0000-4000-8000-000000000005', 'pedido_venda', 'aguardando_pagamento', 49.9, 'Pedido aguardando pagamento (seed)'],
  ]
  console.log('config ok')
  for (const [id, tipo, codigo, total, obs] of pedidos) {
    const { error } = await supabase.from('PedidoVenda').upsert(
      {
        id,
        clienteId: cliente.id,
        statusPedidoVendaId: await statusId(codigo),
        tipo,
        origem: 'loja',
        precoSubtotal: total,
        precoTotal: total,
        valorFrete: 0,
        observacoes: obs,
        enderecoEntrega: {
          cep: '01310100',
          logradouro: 'Av. Paulista',
          numero: '1000',
          bairro: 'Bela Vista',
          cidade: 'São Paulo',
          uf: 'SP',
        },
      },
      { onConflict: 'id' },
    )
    if (error) throw error
    await supabase.from('PedidoVendaItem').upsert(
      {
        id: id.replace('d1000000', 'd2000000'),
        pedidoVendaId: id,
        tipo: 'portfolio',
        descricao: 'Chaveiro InGift',
        quantidade: 1,
        precoUnitario: total,
        valorTotal: total,
      },
      { onConflict: 'id' },
    )
  }

  const { error: consErr } = await supabase.from('Consignacao').upsert(
    {
      id: 'e1000000-0000-4000-8000-000000000001',
      clienteId: cliente.id,
      status: 'aberta',
      observacoes: 'Consignação aberta (seed)',
    },
    { onConflict: 'id' },
  )
  if (consErr) throw consErr
  const { error: itemConsErr } = await supabase.from('ConsignacaoItem').upsert(
    {
      id: 'e1000000-0000-4000-8000-000000000002',
      consignacaoId: 'e1000000-0000-4000-8000-000000000001',
      descricao: 'Chaveiro consignado',
      quantidade: 2,
      precoUnitario: 40,
      valorTotal: 80,
      vendido: false,
    },
    { onConflict: 'id' },
  )
  if (itemConsErr) throw itemConsErr

  if (porCodigo.receita_vendas) {
    // O trigger sincronizarFaturamentoOrcamento ainda lê NEW.orcamentoId,
    // coluna removida na migration 056. O insert pelo app quebra; o seed
    // grava o título sem disparar triggers só para a lista ter dado.
    const db = process.env.DB_CONTAINER || 'supabase_db_ingift-next'
    execFileSync(
      'docker',
      ['exec', '-i', db, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'],
      {
        input: `
          begin;
          set local session_replication_role = replica;
          insert into public."FinanceiroTitulo" (
            id, tipo, "planoContaId", valor, "valorBaixado", status, "dataVencimento", descricao, "clienteId"
          ) values (
            'f1000000-0000-4000-8000-000000000001', 'receita', '${porCodigo.receita_vendas}',
            89.90, 0, 'pendente', '2026-12-31', 'Receita do pedido pago (seed)', '${cliente.id}'
          ) on conflict (id) do nothing;
          commit;
        `,
      },
    )
  }

  const { error: preErr } = await supabase.from('PrePedido').upsert(
    {
      id: 'f2000000-0000-4000-8000-000000000001',
      marketplace: 'loja',
      origem: 'loja',
      nomeComprador: cliente.nome,
      emailComprador: cliente.email,
      status: 'pedido_pago',
      clienteId: cliente.id,
      subtotal: 49.9,
      valorFrete: 18.9,
      valorTotal: 68.8,
      observacoes: 'Pré-pedido pago aguardando conversão (seed)',
    },
    { onConflict: 'id' },
  )
  if (preErr) throw preErr

  console.log('seed ok', { admin: admin.id, cliente: clienteAuth.id, clienteId: cliente.id })
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
