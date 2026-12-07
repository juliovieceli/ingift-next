-- RPC fecharFinanceiroPedido com params camelCase + frete a pagar (sem baixa)

DROP FUNCTION IF EXISTS public."fecharFinanceiroPedido"(UUID, TEXT, NUMERIC, NUMERIC, TEXT);

CREATE OR REPLACE FUNCTION public."fecharFinanceiroPedido"(
  "p_pedidoVendaId" UUID,
  "p_canal"         TEXT,
  "p_valorVenda"    NUMERIC,
  "p_valorTaxa"     NUMERIC DEFAULT 0,
  "p_observacoes"   TEXT DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido        RECORD;
  v_cfg           RECORD;
  v_statusPago    UUID;
  v_statusCodigo  TEXT;
  v_pagId         UUID;
  v_tituloRecId   UUID;
  v_tituloDespId  UUID;
  v_tituloFreteId UUID;
  v_planoFreteId  UUID;
  v_clienteNome   TEXT;
  v_obs           TEXT;
  v_canal         TEXT;
  v_taxa          NUMERIC;
  v_valorFrete    NUMERIC(12,2) := 0;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  v_canal := lower(trim(COALESCE("p_canal", '')));
  IF v_canal NOT IN ('presencial', 'shopee') THEN
    RAISE EXCEPTION 'Canal inválido — use presencial ou shopee';
  END IF;

  IF "p_valorVenda" IS NULL OR "p_valorVenda" <= 0 THEN
    RAISE EXCEPTION 'Valor da venda deve ser positivo';
  END IF;

  IF v_canal = 'presencial' THEN
    v_taxa := 0;
  ELSE
    v_taxa := COALESCE("p_valorTaxa", 0);
    IF v_taxa < 0 THEN
      RAISE EXCEPTION 'Valor da taxa não pode ser negativo';
    ELSIF v_taxa > "p_valorVenda" THEN
      RAISE EXCEPTION 'Valor da taxa não pode ser maior que a venda';
    END IF;
  END IF;

  SELECT * INTO v_pedido FROM public."PedidoVenda" WHERE "id" = "p_pedidoVendaId" FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido de venda não encontrado'; END IF;

  SELECT s."codigo" INTO v_statusCodigo
  FROM public."PedidoVendaStatus" s
  WHERE s."id" = v_pedido."statusPedidoVendaId";
  IF v_statusCodigo IS DISTINCT FROM 'aguardando_pagamento' THEN
    RAISE EXCEPTION 'Pedido não está aguardando pagamento';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public."PedidoVendaPagamento" p
    WHERE p."pedidoVendaId" = "p_pedidoVendaId" AND p."status" = 'confirmado'
  ) THEN
    RAISE EXCEPTION 'Pedido já possui pagamento confirmado';
  END IF;

  SELECT * INTO v_cfg FROM public."SistemaConfiguracao" WHERE "id" = 1;
  IF v_cfg."pedidoFechamentoContaCaixaId" IS NULL
     OR v_cfg."pedidoFechamentoPlanoReceitaId" IS NULL THEN
    RAISE EXCEPTION 'Configure conta caixa e plano de receita do fechamento de pedido em Configurações';
  END IF;
  IF v_canal = 'shopee' AND v_taxa > 0
     AND v_cfg."pedidoFechamentoPlanoDespesaTaxaId" IS NULL THEN
    RAISE EXCEPTION 'Configure o plano de despesa da taxa marketplace em Configurações';
  END IF;

  SELECT COALESCE(SUM("valorTotal"), 0) INTO v_valorFrete
  FROM public."PedidoVendaItem"
  WHERE "pedidoVendaId" = "p_pedidoVendaId" AND "tipo" = 'frete';
  IF COALESCE(v_valorFrete, 0) <= 0 THEN
    v_valorFrete := COALESCE(v_pedido."valorFrete", 0);
  END IF;

  IF v_valorFrete > 0 THEN
    SELECT "id" INTO v_planoFreteId
    FROM public."FinanceiroPlanoConta"
    WHERE "codigo" = 'despesa_frete_cliente' AND "ativo" = true
    LIMIT 1;
    IF v_planoFreteId IS NULL THEN
      RAISE EXCEPTION 'Plano de contas de frete não encontrado (despesa_frete_cliente)';
    END IF;
  END IF;

  SELECT c."nome" INTO v_clienteNome
  FROM public."Cliente" c WHERE c."id" = v_pedido."clienteId";

  v_obs := CASE
    WHEN v_clienteNome IS NOT NULL AND length(trim(v_clienteNome)) > 0
      THEN trim(v_clienteNome) || ' · Pedido #' || v_pedido."numeroSequencial"
    ELSE 'Pedido #' || v_pedido."numeroSequencial"
  END;
  IF "p_observacoes" IS NOT NULL AND length(trim("p_observacoes")) > 0 THEN
    v_obs := v_obs || ' · ' || trim("p_observacoes");
  END IF;

  INSERT INTO public."FinanceiroTitulo" (
    "tipo", "planoContaId", "valor", "dataVencimento", "descricao",
    "clienteId", "pedidoVendaId", "observacoes", "criadoPor"
  ) VALUES (
    'receita',
    v_cfg."pedidoFechamentoPlanoReceitaId",
    "p_valorVenda",
    CURRENT_DATE,
    COALESCE(NULLIF(trim("p_observacoes"), ''), 'Pedido #' || v_pedido."numeroSequencial" || ' · ' || v_canal),
    v_pedido."clienteId",
    "p_pedidoVendaId",
    v_obs,
    auth.uid()
  )
  RETURNING "id" INTO v_tituloRecId;

  PERFORM public."registrarBaixaTitulo"(
    v_tituloRecId,
    v_cfg."pedidoFechamentoContaCaixaId",
    "p_valorVenda",
    CURRENT_DATE,
    'Fechamento ' || v_canal
  );

  IF v_valorFrete > 0 THEN
    INSERT INTO public."FinanceiroTitulo" (
      "tipo", "planoContaId", "valor", "dataVencimento", "descricao",
      "clienteId", "pedidoVendaId", "observacoes", "criadoPor"
    ) VALUES (
      'despesa',
      v_planoFreteId,
      v_valorFrete,
      CURRENT_DATE,
      'Frete · Pedido #' || v_pedido."numeroSequencial",
      v_pedido."clienteId",
      "p_pedidoVendaId",
      'Frete por conta do cliente · Pedido #' || v_pedido."numeroSequencial",
      auth.uid()
    )
    RETURNING "id" INTO v_tituloFreteId;
  END IF;

  IF v_canal = 'shopee' AND v_taxa > 0 THEN
    INSERT INTO public."FinanceiroTitulo" (
      "tipo", "planoContaId", "valor", "dataVencimento", "descricao",
      "clienteId", "pedidoVendaId", "observacoes", "criadoPor"
    ) VALUES (
      'despesa',
      v_cfg."pedidoFechamentoPlanoDespesaTaxaId",
      v_taxa,
      CURRENT_DATE,
      'Taxa Shopee · Pedido #' || v_pedido."numeroSequencial",
      v_pedido."clienteId",
      "p_pedidoVendaId",
      v_obs,
      auth.uid()
    )
    RETURNING "id" INTO v_tituloDespId;

    PERFORM public."registrarBaixaTitulo"(
      v_tituloDespId,
      v_cfg."pedidoFechamentoContaCaixaId",
      v_taxa,
      CURRENT_DATE,
      'Taxa Shopee'
    );
  END IF;

  INSERT INTO public."PedidoVendaPagamento" (
    "pedidoVendaId", "provider", "status", "valor", "observacoes",
    "financeiroTituloId", "criadoPor", "metadata"
  ) VALUES (
    "p_pedidoVendaId",
    'manual',
    'confirmado',
    "p_valorVenda",
    "p_observacoes",
    v_tituloRecId,
    auth.uid(),
    jsonb_build_object(
      'canal', v_canal,
      'valorTaxa', v_taxa,
      'tituloDespesaTaxaId', v_tituloDespId,
      'tituloDespesaFreteId', v_tituloFreteId,
      'valorFrete', v_valorFrete,
      'contaCaixaId', v_cfg."pedidoFechamentoContaCaixaId"
    )
  )
  RETURNING "id" INTO v_pagId;

  SELECT "id" INTO v_statusPago
  FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'pago' AND "ativo" = true
  LIMIT 1;

  IF v_statusPago IS NOT NULL THEN
    PERFORM public."atualizarStatusPedidoVenda"("p_pedidoVendaId", v_statusPago, 'Pagamento ' || v_canal);
  END IF;

  RETURN v_pagId;
END;
$$;

GRANT EXECUTE ON FUNCTION public."fecharFinanceiroPedido"(UUID, TEXT, NUMERIC, NUMERIC, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
