-- Stripe checkout: criar pedido a partir do carrinho e confirmar pagamento via webhook

CREATE OR REPLACE FUNCTION public."criarCheckoutPedido"(
  p_sessionId       TEXT,
  p_userId          UUID,
  p_enderecoEntrega JSONB,
  p_salvarEndereco  BOOLEAN DEFAULT false
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_carrinho    RECORD;
  v_clienteId   UUID;
  v_statusId    UUID;
  v_pedidoId    UUID;
  v_frete       NUMERIC(12,2);
  v_subtotal    NUMERIC(12,2) := 0;
  v_item        JSONB;
  v_pid         UUID;
  v_qtd         NUMERIC;
  v_portfolio   RECORD;
BEGIN
  IF NOT public."ehCliente"() AND auth.uid() IS DISTINCT FROM p_userId THEN
    RAISE EXCEPTION 'Não autorizado';
  END IF;

  SELECT c."id" INTO v_clienteId
  FROM public."Cliente" c
  WHERE c."authUserId" = p_userId
  LIMIT 1;

  IF v_clienteId IS NULL THEN
    RAISE EXCEPTION 'Cliente não encontrado para o usuário';
  END IF;

  IF p_salvarEndereco THEN
    UPDATE public."Cliente"
    SET "enderecoEntrega" = p_enderecoEntrega, "atualizadoEm" = now()
    WHERE "id" = v_clienteId;
  END IF;

  SELECT * INTO v_carrinho FROM public."CarrinhoLoja" WHERE "sessionId" = p_sessionId;
  IF NOT FOUND OR jsonb_array_length(v_carrinho."itens") = 0 THEN
    RAISE EXCEPTION 'Carrinho vazio';
  END IF;

  SELECT COALESCE("freteFixo", 0) INTO v_frete FROM public."SistemaConfiguracao" LIMIT 1;

  SELECT "id" INTO v_statusId FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'aguardando_pagamento' LIMIT 1;

  INSERT INTO public."PedidoVenda" (
    "clienteId", "statusPedidoVendaId", "origem",
    "precoSubtotal", "valorFrete", "precoTotal", "enderecoEntrega", "criadoPor"
  ) VALUES (
    v_clienteId, v_statusId, 'loja',
    0, v_frete, 0, COALESCE(p_enderecoEntrega, '{}'::jsonb), p_userId
  )
  RETURNING "id" INTO v_pedidoId;

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_carrinho."itens")
  LOOP
    v_pid := (v_item->>'portfolioItemId')::UUID;
    v_qtd := (v_item->>'quantidade')::NUMERIC;
    SELECT * INTO v_portfolio FROM public."PortfolioItem"
    WHERE "id" = v_pid AND "disponivelVenda" = true AND "publicado" = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Item indisponível: %', v_pid;
    END IF;
    INSERT INTO public."PedidoVendaItem" (
      "pedidoVendaId", "tipo", "descricao", "quantidade",
      "precoUnitario", "valorTotal", "portfolioItemId"
    ) VALUES (
      v_pedidoId, 'portfolio', v_portfolio."titulo", v_qtd,
      v_portfolio."preco", v_portfolio."preco" * v_qtd, v_pid
    );
    v_subtotal := v_subtotal + v_portfolio."preco" * v_qtd;
  END LOOP;

  UPDATE public."PedidoVenda"
  SET "precoSubtotal" = v_subtotal,
      "precoTotal" = v_subtotal + v_frete
  WHERE "id" = v_pedidoId;

  UPDATE public."CarrinhoLoja" SET "itens" = '[]'::jsonb WHERE "sessionId" = p_sessionId;

  RETURN v_pedidoId;
END;
$$;

CREATE OR REPLACE FUNCTION public."confirmarPagamentoStripe"(
  p_pedidoVendaId     UUID,
  p_providerPaymentId TEXT,
  p_metadata          JSONB DEFAULT '{}'
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido   RECORD;
  v_statusId UUID;
  v_pagId    UUID;
BEGIN
  SELECT * INTO v_pedido FROM public."PedidoVenda" WHERE "id" = p_pedidoVendaId FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;

  SELECT "id" INTO v_statusId FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'pago' LIMIT 1;

  INSERT INTO public."PedidoVendaPagamento" (
    "pedidoVendaId", "provider", "providerPaymentId", "status", "valor", "metadata"
  ) VALUES (
    p_pedidoVendaId, 'stripe', p_providerPaymentId, 'confirmado',
    v_pedido."precoTotal", COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING "id" INTO v_pagId;

  IF v_statusId IS NOT NULL THEN
    PERFORM public."atualizarStatusPedidoVenda"(p_pedidoVendaId, v_statusId, 'Pagamento Stripe confirmado');
  END IF;

  RETURN v_pagId;
END;
$$;

GRANT EXECUTE ON FUNCTION public."criarCheckoutPedido"(TEXT, UUID, JSONB, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public."confirmarPagamentoStripe"(UUID, TEXT, JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public."obterCarrinho"(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public."atualizarCarrinho"(TEXT, JSONB, UUID) TO anon, authenticated;
