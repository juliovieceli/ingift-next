-- =============================================================
-- 049: RPCs Pedido tipo orcamento → venda | consignacao
-- =============================================================

CREATE OR REPLACE FUNCTION public."statusPedidoPermitidoParaTipo"(
  p_tipo TEXT,
  p_statusCodigo TEXT
)
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public."PedidoTipoStatus"
    WHERE "tipo" = p_tipo AND "statusCodigo" = p_statusCodigo AND "permitido" = true
  );
$$;

CREATE OR REPLACE FUNCTION public."criarPedidoOrcamento"(
  "p_clienteId" UUID,
  "p_observacoes" TEXT DEFAULT NULL,
  "p_configuracaoImpressoraId" UUID DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_statusId UUID;
  v_pedidoId UUID;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT "id" INTO v_statusId
  FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'em_aberto' AND "ativo" = true
  LIMIT 1;
  IF v_statusId IS NULL THEN
    RAISE EXCEPTION 'Status em_aberto não encontrado';
  END IF;

  INSERT INTO public."PedidoVenda" (
    "clienteId", "statusPedidoVendaId", "origem", "tipo",
    "configuracaoImpressoraId", "observacoes", "criadoPor"
  ) VALUES (
    "p_clienteId",
    v_statusId,
    'interno',
    'orcamento',
    "p_configuracaoImpressoraId",
    "p_observacoes",
    auth.uid()
  )
  RETURNING "id" INTO v_pedidoId;

  RETURN v_pedidoId;
END;
$$;

CREATE OR REPLACE FUNCTION public."converterPedidoOrcamentoParaVenda"(
  "p_pedidoVendaId" UUID
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ped RECORD;
  v_statusId UUID;
  v_statusAntigo UUID;
  v_qtdItens INT;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT * INTO v_ped FROM public."PedidoVenda" WHERE "id" = "p_pedidoVendaId" FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;
  IF v_ped."tipo" IS DISTINCT FROM 'orcamento' THEN
    RAISE EXCEPTION 'Só pedidos tipo orçamento podem ser convertidos em venda';
  END IF;
  IF v_ped."travado" THEN RAISE EXCEPTION 'Pedido travado'; END IF;
  IF v_ped."consignacaoId" IS NOT NULL THEN
    RAISE EXCEPTION 'Pedido já vinculado a consignação';
  END IF;

  SELECT COUNT(*)::INT INTO v_qtdItens
  FROM public."PedidoVendaItem"
  WHERE "pedidoVendaId" = "p_pedidoVendaId";
  IF COALESCE(v_qtdItens, 0) = 0 THEN
    RAISE EXCEPTION 'Pedido sem itens — adicione peças antes de converter';
  END IF;

  SELECT "id" INTO v_statusId
  FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'aguardando_pagamento' AND "ativo" = true
  LIMIT 1;
  IF v_statusId IS NULL THEN
    RAISE EXCEPTION 'Status aguardando_pagamento não encontrado';
  END IF;

  v_statusAntigo := v_ped."statusPedidoVendaId";

  UPDATE public."PedidoVenda"
  SET
    "tipo" = 'pedido_venda',
    "origem" = CASE WHEN "origem" IN ('loja', 'marketplace') THEN "origem" ELSE 'interno' END,
    "statusPedidoVendaId" = v_statusId,
    "atualizadoPor" = auth.uid()
  WHERE "id" = "p_pedidoVendaId";

  INSERT INTO public."PedidoVendaStatusHistorico"
    ("pedidoVendaId", "statusAnteriorId", "statusNovoId", "observacoes", "alteradoPor")
  VALUES
    ("p_pedidoVendaId", v_statusAntigo, v_statusId, 'Convertido de orçamento para pedido de venda', auth.uid());

  RETURN "p_pedidoVendaId";
END;
$$;

CREATE OR REPLACE FUNCTION public."consignarPedido"(
  "p_pedidoVendaId" UUID,
  "p_consignacaoId" UUID DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ped            RECORD;
  v_consignacaoId  UUID;
  v_clienteId      UUID;
  v_item           RECORD;
  v_statusFinal    UUID;
  v_statusAntigo  UUID;
  v_qtd            NUMERIC;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT * INTO v_ped FROM public."PedidoVenda" WHERE "id" = "p_pedidoVendaId" FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;
  IF v_ped."tipo" IS DISTINCT FROM 'orcamento' THEN
    RAISE EXCEPTION 'Só pedidos tipo orçamento podem ser consignados';
  END IF;
  IF v_ped."travado" THEN RAISE EXCEPTION 'Pedido já travado'; END IF;
  IF v_ped."consignacaoId" IS NOT NULL THEN
    RAISE EXCEPTION 'Pedido já consignado';
  END IF;

  SELECT "id" INTO v_statusFinal
  FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'finalizado' AND "ativo" = true
  LIMIT 1;
  IF v_statusFinal IS NULL THEN
    RAISE EXCEPTION 'Status finalizado não encontrado';
  END IF;

  IF "p_consignacaoId" IS NOT NULL THEN
    SELECT "id", "clienteId" INTO v_consignacaoId, v_clienteId
    FROM public."Consignacao"
    WHERE "id" = "p_consignacaoId" AND "status" = 'aberta' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Consignação não encontrada ou não está aberta'; END IF;
    IF v_clienteId <> v_ped."clienteId" THEN
      RAISE EXCEPTION 'A consignação pertence a outro cliente';
    END IF;
  ELSE
    SELECT "id" INTO v_consignacaoId
    FROM public."Consignacao"
    WHERE "clienteId" = v_ped."clienteId" AND "status" = 'aberta' FOR UPDATE;
    IF NOT FOUND THEN
      INSERT INTO public."Consignacao" ("clienteId", "criadoPor")
      VALUES (v_ped."clienteId", auth.uid())
      RETURNING "id" INTO v_consignacaoId;
    END IF;
  END IF;

  FOR v_item IN
    SELECT * FROM public."PedidoVendaItem"
    WHERE "pedidoVendaId" = "p_pedidoVendaId" AND "tipo" IS DISTINCT FROM 'frete'
  LOOP
    v_qtd := GREATEST(COALESCE(v_item."quantidade", 1), 1);
    INSERT INTO public."ConsignacaoItem"
      ("consignacaoId", "pedidoVendaId", "pedidoVendaItemId", "descricao",
       "quantidade", "precoUnitario", "valorTotal", "criadoPor")
    VALUES (
      v_consignacaoId,
      "p_pedidoVendaId",
      v_item."id",
      v_item."descricao",
      v_qtd,
      COALESCE(v_item."precoUnitario", 0),
      COALESCE(v_item."valorTotal", 0),
      auth.uid()
    );
  END LOOP;

  PERFORM public."baixarMaterialPedidoVenda"("p_pedidoVendaId");

  v_statusAntigo := v_ped."statusPedidoVendaId";

  UPDATE public."PedidoVenda"
  SET
    "tipo" = 'consignacao',
    "statusPedidoVendaId" = v_statusFinal,
    "consignacaoId" = v_consignacaoId,
    "travado" = true,
    "atualizadoPor" = auth.uid()
  WHERE "id" = "p_pedidoVendaId";

  INSERT INTO public."PedidoVendaStatusHistorico"
    ("pedidoVendaId", "statusAnteriorId", "statusNovoId", "observacoes", "alteradoPor")
  VALUES
    ("p_pedidoVendaId", v_statusAntigo, v_statusFinal, 'Convertido de orçamento para consignação', auth.uid());

  RETURN v_consignacaoId;
END;
$$;

-- Validar tipo×status; histórico via trigger existente (app.pedido_status_obs)
CREATE OR REPLACE FUNCTION public."atualizarStatusPedidoVenda"(
  p_pedidoVendaId UUID,
  p_statusId UUID,
  p_observacoes TEXT DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ped RECORD;
  v_status RECORD;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT * INTO v_ped FROM public."PedidoVenda" WHERE "id" = p_pedidoVendaId FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido de venda não encontrado'; END IF;

  SELECT * INTO v_status FROM public."PedidoVendaStatus" WHERE "id" = p_statusId AND "ativo" = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Status inválido ou inativo'; END IF;

  IF NOT public."statusPedidoPermitidoParaTipo"(COALESCE(v_ped."tipo", 'pedido_venda'), v_status."codigo") THEN
    RAISE EXCEPTION 'Status % não permitido para tipo %', v_status."codigo", v_ped."tipo";
  END IF;

  IF v_ped."statusPedidoVendaId" IS NOT DISTINCT FROM p_statusId THEN
    RETURN p_pedidoVendaId;
  END IF;

  PERFORM set_config('app.pedido_status_obs', COALESCE(p_observacoes, ''), true);

  UPDATE public."PedidoVenda"
  SET
    "statusPedidoVendaId" = p_statusId,
    "atualizadoPor" = auth.uid()
  WHERE "id" = p_pedidoVendaId;

  RETURN p_pedidoVendaId;
END;
$$;

-- Loja/marketplace: garantir tipo pedido_venda nos inserts existentes via default
-- (coluna já default pedido_venda; pedidos de checkout continuam corretos)

GRANT EXECUTE ON FUNCTION public."statusPedidoPermitidoParaTipo"(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public."criarPedidoOrcamento"(UUID, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public."converterPedidoOrcamentoParaVenda"(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public."consignarPedido"(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public."atualizarStatusPedidoVenda"(UUID, UUID, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
