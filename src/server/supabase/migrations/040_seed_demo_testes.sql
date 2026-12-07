-- Seed demo para banco de testes: Cliente + Material + Orçamento com peça.
-- Idempotente (UUIDs fixos + ON CONFLICT DO NOTHING).
-- PedidoVenda: converter o orçamento na UI (RPC converterOrcamentoParaPedidoVenda).

-- ---------------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------------
INSERT INTO public."Cliente" (
  "id", "nome", "telefone", "email", "documento", "endereco", "observacoes", "ativo", "enderecoEntrega"
) VALUES
  (
    'a1000000-0000-4000-8000-000000000001',
    'Cliente Demo SP',
    '11999990001',
    'cliente.demo.sp@ingift.test',
    '12345678901',
    'Rua das Flores, 100 — São Paulo/SP',
    'Cliente de testes (seed demo)',
    true,
    '{"cidade":"São Paulo","uf":"SP","cep":"01310-100"}'::jsonb
  ),
  (
    'a1000000-0000-4000-8000-000000000002',
    'Cliente Demo RJ',
    '21999990002',
    'cliente.demo.rj@ingift.test',
    '98765432100',
    'Av. Atlântica, 200 — Rio de Janeiro/RJ',
    'Cliente de testes (seed demo)',
    true,
    '{"cidade":"Rio de Janeiro","uf":"RJ","cep":"22010-000"}'::jsonb
  )
ON CONFLICT ("id") DO NOTHING;

-- ---------------------------------------------------------------------------
-- Materials (substituto de Produto para composição / estoque)
-- ---------------------------------------------------------------------------
INSERT INTO public."Material" (
  "id", "nome", "descricao", "categoria", "unidadeMedida",
  "estoqueAtual", "estoqueReservado", "estoqueMinimo", "custoMedioUnitario",
  "tipoMaterial", "cor", "marca", "ativo"
) VALUES
  (
    'b1000000-0000-4000-8000-000000000001',
    'PLA Preto — seed',
    'Filamento PLA preto para testes',
    'filamento', 'gr',
    5000, 0, 200, 0.0800,
    'PLA', 'Preto', 'Seed', true
  ),
  (
    'b1000000-0000-4000-8000-000000000002',
    'PLA Branco — seed',
    'Filamento PLA branco para testes',
    'filamento', 'gr',
    4000, 0, 200, 0.0850,
    'PLA', 'Branco', 'Seed', true
  ),
  (
    'b1000000-0000-4000-8000-000000000003',
    'Caixa kraft P — seed',
    'Embalagem caixa pequena',
    'embalagem', 'un',
    100, 0, 10, 1.5000,
    NULL, NULL, 'Seed', true
  ),
  (
    'b1000000-0000-4000-8000-000000000004',
    'Cordão nylon — seed',
    'Adereço para chaveiros',
    'adereco', 'un',
    200, 0, 20, 0.3500,
    NULL, NULL, 'Seed', true
  )
ON CONFLICT ("id") DO NOTHING;

-- ---------------------------------------------------------------------------
-- Orçamento + item + composição
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_statusId     UUID;
  v_impressoraId UUID;
  v_clienteId    UUID := 'a1000000-0000-4000-8000-000000000001';
  v_orcamentoId  UUID := 'c1000000-0000-4000-8000-000000000001';
  v_itemId       UUID := 'c1000000-0000-4000-8000-000000000002';
  v_compId       UUID := 'c1000000-0000-4000-8000-000000000003';
  v_materialId   UUID := 'b1000000-0000-4000-8000-000000000001';
  -- Custos demo (chaveiro ~25g, 1h30, margem 2.5)
  v_pesoG        NUMERIC := 25;
  v_custoUnit    NUMERIC := 0.0800;
  v_custoMat     NUMERIC := 2.00;   -- 25 * 0.08
  v_custoEnergia NUMERIC := 0.19;   -- 1.5h * 0.15 kWh * 0.85
  v_custoDeprec  NUMERIC := 1.05;   -- 1.5h * (3500/5000)
  v_custoProd    NUMERIC := 3.24;   -- mat + energia + deprec
  v_custoFalha   NUMERIC := 3.73;   -- * 1.15
  v_precoFinal   NUMERIC := 9.32;   -- * 2.5
BEGIN
  SELECT "id" INTO v_statusId
  FROM public."OrcamentoStatus"
  WHERE "codigo" = 'em_digitacao'
  LIMIT 1;

  IF v_statusId IS NULL THEN
    RAISE EXCEPTION 'OrcamentoStatus em_digitacao não encontrado — rode as migrations base antes';
  END IF;

  SELECT "id" INTO v_impressoraId
  FROM public."ImpressoraConfiguracao"
  ORDER BY "criadoEm" NULLS LAST, "nome"
  LIMIT 1;

  INSERT INTO public."Orcamento" (
    "id",
    "clienteId",
    "statusOrcamentoId",
    "configuracaoImpressoraId",
    "origem",
    "observacoes",
    "custoSubtotal",
    "precoTotal",
    "travado",
    "faturado",
    "consignado"
  ) VALUES (
    v_orcamentoId,
    v_clienteId,
    v_statusId,
    v_impressoraId,
    'manual',
    'Orçamento demo (seed) — pronto para editar ou converter em pedido',
    v_custoProd,
    v_precoFinal,
    false,
    false,
    false
  )
  ON CONFLICT ("id") DO NOTHING;

  INSERT INTO public."OrcamentoItem" (
    "id",
    "orcamentoId",
    "nomePeca",
    "tipoItem",
    "tempoHoras",
    "tempoMinutos",
    "quantidade",
    "pesoTotalG",
    "custoMaterial",
    "custoEnergia",
    "custoDepreciacao",
    "precoUnitario",
    "precoTotal",
    "ordem",
    "aplicarMargem",
    "consumoKwh",
    "precoKwh",
    "valorMaquina",
    "vidaUtilHoras",
    "taxaFalha",
    "margemMultiplicador",
    "taxaMarketplace",
    "custoProducaoTotal",
    "custoAposFalha",
    "precoVenda",
    "precoFinal",
    "lucroEfetivo",
    "margemEfetiva",
    "ehFrete"
  ) VALUES (
    v_itemId,
    v_orcamentoId,
    'Chaveiro demo — seed',
    'peca',
    1,
    30,
    1,
    v_pesoG,
    v_custoMat,
    v_custoEnergia,
    v_custoDeprec,
    v_precoFinal,
    v_precoFinal,
    0,
    true,
    0.15,
    0.85,
    3500,
    5000,
    0.15,
    2.5,
    0,
    v_custoProd,
    v_custoFalha,
    v_precoFinal,
    v_precoFinal,
    v_precoFinal - v_custoProd,
    CASE WHEN v_custoProd > 0 THEN (v_precoFinal - v_custoProd) / v_custoProd ELSE 0 END,
    false
  )
  ON CONFLICT ("id") DO NOTHING;

  INSERT INTO public."OrcamentoItemComposicao" (
    "id",
    "itemOrcamentoId",
    "materialId",
    "categoria",
    "descricao",
    "tipo",
    "cor",
    "quantidade",
    "unidadeMedida",
    "custoUnitario",
    "custoTotal",
    "pesoG",
    "ordem"
  ) VALUES (
    v_compId,
    v_itemId,
    v_materialId,
    'filamento',
    'PLA Preto — seed',
    'PLA',
    'Preto',
    v_pesoG,
    'gr',
    v_custoUnit,
    v_custoMat,
    v_pesoG,
    0
  )
  ON CONFLICT ("id") DO NOTHING;
END $$;
