-- Converter pedido/consignado sem exigir produção; marcar Aprovado; inserts mais seguros
-- Parâmetros entre aspas: o PostgREST resolve rpc({ p_orcamentoId }) pelo nome camelCase.

DROP FUNCTION IF EXISTS public."consignarOrcamento"(UUID, UUID);
DROP FUNCTION IF EXISTS public."converterOrcamentoParaPedidoVenda"(UUID);

CREATE OR REPLACE FUNCTION public."consignarOrcamento"(
  "p_orcamentoId"   UUID,
  "p_consignacaoId" UUID DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_orc            RECORD;
  v_consignacaoId  UUID;
  v_clienteId      UUID;
  v_item           RECORD;
  v_statusAprovado UUID;
  v_qtd            NUMERIC;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT * INTO v_orc FROM public."Orcamento" WHERE "id" = "p_orcamentoId" FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado'; END IF;
  IF v_orc."pedidoVendaId" IS NOT NULL THEN
    RAISE EXCEPTION 'Orçamento já convertido em pedido — não pode ser consignado';
  END IF;
  IF v_orc."faturado" THEN RAISE EXCEPTION 'Orçamento faturado — não pode ser consignado'; END IF;
  IF v_orc."consignado" THEN RAISE EXCEPTION 'Orçamento já consignado'; END IF;

  SELECT "id" INTO v_statusAprovado
  FROM public."OrcamentoStatus"
  WHERE "codigo" = 'aprovado_aguardando_inicio' AND "ativo" = true
  LIMIT 1;
  IF v_statusAprovado IS NULL THEN
    RAISE EXCEPTION 'Status Aprovado não encontrado';
  END IF;

  IF "p_consignacaoId" IS NOT NULL THEN
    SELECT "id", "clienteId" INTO v_consignacaoId, v_clienteId
    FROM public."Consignacao"
    WHERE "id" = "p_consignacaoId" AND "status" = 'aberta' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Consignação não encontrada ou não está aberta'; END IF;
    IF v_clienteId <> v_orc."clienteId" THEN
      RAISE EXCEPTION 'A consignação pertence a outro cliente';
    END IF;
  ELSE
    SELECT "id" INTO v_consignacaoId
    FROM public."Consignacao"
    WHERE "clienteId" = v_orc."clienteId" AND "status" = 'aberta' FOR UPDATE;
    IF NOT FOUND THEN
      INSERT INTO public."Consignacao" ("clienteId", "criadoPor")
      VALUES (v_orc."clienteId", auth.uid())
      RETURNING "id" INTO v_consignacaoId;
    END IF;
  END IF;

  FOR v_item IN
    SELECT * FROM public."OrcamentoItem"
    WHERE "orcamentoId" = "p_orcamentoId" AND COALESCE("ehFrete", false) = false
  LOOP
    v_qtd := GREATEST(COALESCE(v_item."quantidade", 1), 1);
    INSERT INTO public."ConsignacaoItem"
      ("consignacaoId", "orcamentoId", "orcamentoItemId", "descricao",
       "quantidade", "precoUnitario", "valorTotal", "criadoPor")
    VALUES (
      v_consignacaoId,
      "p_orcamentoId",
      v_item."id",
      v_item."nomePeca",
      v_qtd,
      CASE WHEN v_qtd > 0
        THEN COALESCE(v_item."precoFinal", 0) / v_qtd
        ELSE COALESCE(v_item."precoFinal", 0) END,
      COALESCE(v_item."precoFinal", 0),
      auth.uid()
    );
  END LOOP;

  PERFORM public."baixarMaterialOrcamento"("p_orcamentoId");

  UPDATE public."Orcamento"
  SET
    "consignado" = true,
    "consignacaoId" = v_consignacaoId,
    "travado" = true,
    "statusOrcamentoId" = v_statusAprovado
  WHERE "id" = "p_orcamentoId";

  RETURN v_consignacaoId;
END;
$$;

CREATE OR REPLACE FUNCTION public."converterOrcamentoParaPedidoVenda"(
  "p_orcamentoId" UUID
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_orc            RECORD;
  v_statusId       UUID;
  v_statusAprovado UUID;
  v_pedidoId       UUID;
  v_item           RECORD;
  v_comp           RECORD;
  v_novoItemId     UUID;
  v_custoSubtotal  NUMERIC(12,2) := 0;
  v_precoSubtotal  NUMERIC(12,2) := 0;
  v_valorFrete     NUMERIC(12,2) := 0;
  v_tipoItem       TEXT;
  v_qtdItens       INT;
  v_qtd            NUMERIC;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT * INTO v_orc FROM public."Orcamento" WHERE "id" = "p_orcamentoId" FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado'; END IF;
  IF v_orc."pedidoVendaId" IS NOT NULL THEN
    RAISE EXCEPTION 'Orçamento já convertido em pedido de venda';
  END IF;
  IF COALESCE(v_orc."consignado", false) THEN
    RAISE EXCEPTION 'Orçamento consignado — não pode ser convertido em pedido';
  END IF;

  SELECT COUNT(*)::INT INTO v_qtdItens
  FROM public."OrcamentoItem"
  WHERE "orcamentoId" = "p_orcamentoId";
  IF COALESCE(v_qtdItens, 0) = 0 THEN
    RAISE EXCEPTION 'Orçamento sem itens — adicione peças antes de converter em pedido';
  END IF;

  SELECT "id" INTO v_statusId
  FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'aguardando_pagamento' AND "ativo" = true
  LIMIT 1;
  IF v_statusId IS NULL THEN
    RAISE EXCEPTION 'Status aguardando_pagamento não encontrado';
  END IF;

  SELECT "id" INTO v_statusAprovado
  FROM public."OrcamentoStatus"
  WHERE "codigo" = 'aprovado_aguardando_inicio' AND "ativo" = true
  LIMIT 1;
  IF v_statusAprovado IS NULL THEN
    RAISE EXCEPTION 'Status Aprovado não encontrado';
  END IF;

  SELECT
    COALESCE(SUM(CASE WHEN COALESCE(oi."ehFrete", false) THEN 0 ELSE oi."custoProducaoTotal" END), 0),
    COALESCE(SUM(CASE WHEN COALESCE(oi."ehFrete", false) THEN 0 ELSE oi."precoFinal" END), 0),
    COALESCE(SUM(CASE WHEN COALESCE(oi."ehFrete", false) THEN oi."precoFinal" ELSE 0 END), 0)
  INTO v_custoSubtotal, v_precoSubtotal, v_valorFrete
  FROM public."OrcamentoItem" oi
  WHERE oi."orcamentoId" = "p_orcamentoId";

  INSERT INTO public."PedidoVenda" (
    "clienteId", "statusPedidoVendaId", "origem", "orcamentoId",
    "configuracaoImpressoraId", "custoSubtotal", "precoSubtotal",
    "valorFrete", "valorDesconto", "precoTotal", "observacoes", "criadoPor"
  ) VALUES (
    v_orc."clienteId",
    v_statusId,
    'orcamento',
    "p_orcamentoId",
    v_orc."configuracaoImpressoraId",
    v_custoSubtotal,
    v_precoSubtotal,
    v_valorFrete,
    0,
    COALESCE(v_orc."precoTotal", v_precoSubtotal + v_valorFrete),
    v_orc."observacoes",
    auth.uid()
  )
  RETURNING "id" INTO v_pedidoId;

  FOR v_item IN
    SELECT * FROM public."OrcamentoItem"
    WHERE "orcamentoId" = "p_orcamentoId"
    ORDER BY "ordem", "criadoEm"
  LOOP
    IF COALESCE(v_item."ehFrete", false) THEN
      v_tipoItem := 'frete';
    ELSIF v_item."tipoItem" = 'avulso' THEN
      v_tipoItem := 'avulso';
    ELSE
      v_tipoItem := 'peca';
    END IF;

    v_qtd := GREATEST(COALESCE(v_item."quantidade", 1), 1);

    INSERT INTO public."PedidoVendaItem" (
      "pedidoVendaId", "tipo", "descricao", "quantidade",
      "custoUnitario", "precoUnitario", "valorTotal",
      "orcamentoItemId", "materialId", "ordem"
    ) VALUES (
      v_pedidoId,
      v_tipoItem,
      COALESCE(NULLIF(BTRIM(v_item."nomePeca"), ''), 'Item'),
      v_qtd,
      COALESCE(v_item."custoProducaoTotal", 0) / v_qtd,
      COALESCE(v_item."precoFinal", 0) / v_qtd,
      COALESCE(v_item."precoFinal", 0),
      v_item."id",
      v_item."materialId",
      COALESCE(v_item."ordem", 0)
    )
    RETURNING "id" INTO v_novoItemId;

    FOR v_comp IN
      SELECT * FROM public."OrcamentoItemComposicao"
      WHERE "itemOrcamentoId" = v_item."id"
        AND "materialId" IS NOT NULL
      ORDER BY "ordem"
    LOOP
      INSERT INTO public."PedidoVendaItemComposicao" (
        "pedidoVendaItemId", "materialId", "categoria", "descricao", "tipo", "cor",
        "quantidade", "unidadeMedida", "custoUnitario", "custoTotal", "pesoG", "ordem"
      ) VALUES (
        v_novoItemId,
        v_comp."materialId",
        v_comp."categoria",
        v_comp."descricao",
        v_comp."tipo",
        v_comp."cor",
        v_comp."quantidade",
        v_comp."unidadeMedida",
        v_comp."custoUnitario",
        v_comp."custoTotal",
        v_comp."pesoG",
        v_comp."ordem"
      );
    END LOOP;
  END LOOP;

  UPDATE public."Orcamento"
  SET
    "pedidoVendaId" = v_pedidoId,
    "travado" = true,
    "statusOrcamentoId" = v_statusAprovado
  WHERE "id" = "p_orcamentoId";

  RETURN v_pedidoId;
END;
$$;

GRANT EXECUTE ON FUNCTION public."consignarOrcamento"(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public."converterOrcamentoParaPedidoVenda"(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
