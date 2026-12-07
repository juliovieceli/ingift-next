-- =============================================================
-- 057: Pipeline loja (status) + dados remetente frete
-- =============================================================

-- ---------- 1. Status novos do pipeline pós-pagamento loja ----------
INSERT INTO public."PedidoVendaStatus"
  ("codigo", "nome", "ordem", "cor", "travaEdicao", "reservaEstoque", "baixaEstoque", "liberaReserva", "visivelCliente")
VALUES
  ('precisa_nf',       'Precisa de NF',       22, '#F59E0B', true, false, false, false, true),
  ('precisa_etiqueta', 'Precisa de etiqueta', 24, '#EA580C', true, false, false, false, true),
  ('pendente_envio',   'Pendente de envio',   45, '#0EA5E9', true, false, false, false, true)
ON CONFLICT ("codigo") DO UPDATE SET
  "nome" = EXCLUDED."nome",
  "ordem" = EXCLUDED."ordem",
  "cor" = EXCLUDED."cor",
  "travaEdicao" = EXCLUDED."travaEdicao",
  "visivelCliente" = EXCLUDED."visivelCliente",
  "ativo" = true;

-- Matriz: disponíveis em pedido_venda
INSERT INTO public."PedidoTipoStatus" ("tipo", "statusCodigo") VALUES
  ('pedido_venda', 'precisa_nf'),
  ('pedido_venda', 'precisa_etiqueta'),
  ('pedido_venda', 'pendente_envio')
ON CONFLICT DO NOTHING;

-- Ajuste de ordem dos status existentes no fluxo loja
UPDATE public."PedidoVendaStatus" SET "ordem" = 20 WHERE "codigo" = 'pago';
UPDATE public."PedidoVendaStatus" SET "ordem" = 50 WHERE "codigo" = 'enviado';
UPDATE public."PedidoVendaStatus" SET "ordem" = 60 WHERE "codigo" = 'entregue';

-- ---------- 2. Remetente + pacote na config (UI + emissão etiqueta) ----------
ALTER TABLE public."SistemaConfiguracao"
  ADD COLUMN IF NOT EXISTS "cepOrigem" TEXT,
  ADD COLUMN IF NOT EXISTS "pacotePadraoComprimentoCm" NUMERIC(6,2) NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS "pacotePadraoLarguraCm" NUMERIC(6,2) NOT NULL DEFAULT 19,
  ADD COLUMN IF NOT EXISTS "pacotePadraoAlturaCm" NUMERIC(6,2) NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS "pacotePadraoPesoMinimoG" NUMERIC(10,2) NOT NULL DEFAULT 300,
  ADD COLUMN IF NOT EXISTS "freteRemetenteNome" TEXT,
  ADD COLUMN IF NOT EXISTS "freteRemetenteDocumento" TEXT,
  ADD COLUMN IF NOT EXISTS "freteRemetenteTelefone" TEXT,
  ADD COLUMN IF NOT EXISTS "freteRemetenteEmail" TEXT,
  ADD COLUMN IF NOT EXISTS "freteRemetenteLogradouro" TEXT,
  ADD COLUMN IF NOT EXISTS "freteRemetenteNumero" TEXT,
  ADD COLUMN IF NOT EXISTS "freteRemetenteComplemento" TEXT,
  ADD COLUMN IF NOT EXISTS "freteRemetenteBairro" TEXT,
  ADD COLUMN IF NOT EXISTS "freteRemetenteCidade" TEXT,
  ADD COLUMN IF NOT EXISTS "freteRemetenteUf" TEXT;

-- ---------- 3. Converter loja: mensagem financeira mais clara + frete baixa opcional ----------
CREATE OR REPLACE FUNCTION public."converterPrePedidoEmPedido"(
  p_prePedidoId UUID
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pre           RECORD;
  v_item          RECORD;
  v_pag           RECORD;
  v_cfg           RECORD;
  v_statusPago    UUID;
  v_pedidoId      UUID;
  v_tituloRecId   UUID;
  v_tituloFreteId UUID;
  v_planoFreteId  UUID;
  v_clienteNome   TEXT;
  v_portfolio     RECORD;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT * INTO v_pre FROM public."PrePedido" WHERE "id" = p_prePedidoId FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pré-pedido não encontrado'; END IF;
  IF v_pre."origem" <> 'loja' THEN RAISE EXCEPTION 'Somente pré-pedidos da loja'; END IF;
  IF v_pre."status" <> 'pedido_pago' THEN
    RAISE EXCEPTION 'Pré-pedido deve estar com status pedido_pago (atual: %). Confirme o pagamento Stripe antes de converter.', v_pre."status";
  END IF;
  IF v_pre."pedidoVendaId" IS NOT NULL THEN RAISE EXCEPTION 'Pré-pedido já convertido'; END IF;

  FOR v_item IN SELECT * FROM public."PrePedidoItem" WHERE "prePedidoId" = p_prePedidoId
  LOOP
    IF v_item."portfolioItemId" IS NOT NULL THEN
      SELECT * INTO v_portfolio FROM public."PortfolioItem" WHERE "id" = v_item."portfolioItemId";
      IF v_portfolio."estoqueDisponivel" IS NOT NULL AND v_portfolio."estoqueDisponivel" < v_item."quantidade" THEN
        RAISE EXCEPTION 'Estoque insuficiente na conversão: %', v_item."descricao";
      END IF;
    END IF;
  END LOOP;

  SELECT * INTO v_pag FROM public."PrePedidoPagamento"
  WHERE "prePedidoId" = p_prePedidoId AND "status" = 'pago' LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pagamento confirmado não encontrado. Aguarde o webhook Stripe (checkout.session.completed).';
  END IF;

  SELECT * INTO v_cfg FROM public."SistemaConfiguracao" WHERE "id" = 1;
  IF v_cfg."pedidoFechamentoContaCaixaId" IS NULL OR v_cfg."pedidoFechamentoPlanoReceitaId" IS NULL THEN
    RAISE EXCEPTION 'Configure conta caixa e plano de receita em Configurações (fechamento financeiro) antes de converter.';
  END IF;

  SELECT "id" INTO v_statusPago FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'pago' AND "ativo" = true LIMIT 1;
  IF v_statusPago IS NULL THEN RAISE EXCEPTION 'Status pago não encontrado'; END IF;

  INSERT INTO public."PedidoVenda" (
    "clienteId", "statusPedidoVendaId", "origem", "tipo", "prePedidoId",
    "precoSubtotal", "valorFrete", "precoTotal", "enderecoEntrega", "criadoPor"
  ) VALUES (
    v_pre."clienteId", v_statusPago, 'loja', 'pedido_venda', p_prePedidoId,
    v_pre."subtotal", v_pre."valorFrete", v_pre."valorTotal",
    COALESCE(v_pre."enderecoEntrega", '{}'::jsonb), auth.uid()
  )
  RETURNING "id" INTO v_pedidoId;

  FOR v_item IN SELECT * FROM public."PrePedidoItem" WHERE "prePedidoId" = p_prePedidoId ORDER BY "ordem", "criadoEm"
  LOOP
    INSERT INTO public."PedidoVendaItem" (
      "pedidoVendaId", "tipo", "descricao", "quantidade",
      "precoUnitario", "valorTotal", "portfolioItemId", "ordem"
    ) VALUES (
      v_pedidoId, 'portfolio', v_item."descricao", v_item."quantidade",
      v_item."precoUnitario", v_item."valorTotal", v_item."portfolioItemId", COALESCE(v_item."ordem", 0)
    );
  END LOOP;

  IF COALESCE(v_pre."valorFrete", 0) > 0 THEN
    INSERT INTO public."PedidoVendaItem" (
      "pedidoVendaId", "tipo", "descricao", "quantidade", "precoUnitario", "valorTotal"
    ) VALUES (
      v_pedidoId, 'frete', 'Frete', 1, v_pre."valorFrete", v_pre."valorFrete"
    );
  END IF;

  SELECT c."nome" INTO v_clienteNome FROM public."Cliente" c WHERE c."id" = v_pre."clienteId";

  INSERT INTO public."FinanceiroTitulo" (
    "tipo", "planoContaId", "valor", "dataVencimento", "descricao",
    "clienteId", "pedidoVendaId", "criadoPor"
  ) VALUES (
    'receita', v_cfg."pedidoFechamentoPlanoReceitaId", v_pre."valorTotal", CURRENT_DATE,
    'Loja online · Pré-pedido #' || v_pre."numeroSequencial",
    v_pre."clienteId", v_pedidoId, auth.uid()
  )
  RETURNING "id" INTO v_tituloRecId;

  PERFORM public."registrarBaixaTitulo"(
    v_tituloRecId, v_cfg."pedidoFechamentoContaCaixaId",
    v_pre."valorTotal", CURRENT_DATE, 'Pagamento loja online'
  );

  IF COALESCE(v_pre."valorFrete", 0) > 0 THEN
    SELECT "id" INTO v_planoFreteId FROM public."FinanceiroPlanoConta"
    WHERE "codigo" = 'despesa_frete_cliente' AND "ativo" = true LIMIT 1;
    IF v_planoFreteId IS NOT NULL THEN
      INSERT INTO public."FinanceiroTitulo" (
        "tipo", "planoContaId", "valor", "dataVencimento", "descricao",
        "clienteId", "pedidoVendaId", "criadoPor"
      ) VALUES (
        'despesa', v_planoFreteId, v_pre."valorFrete", CURRENT_DATE,
        'Frete · Pré-pedido #' || v_pre."numeroSequencial",
        v_pre."clienteId", v_pedidoId, auth.uid()
      )
      RETURNING "id" INTO v_tituloFreteId;

      -- Baixa da despesa de frete na mesma conta (custo já pago via SuperFrete depois)
      PERFORM public."registrarBaixaTitulo"(
        v_tituloFreteId, v_cfg."pedidoFechamentoContaCaixaId",
        v_pre."valorFrete", CURRENT_DATE, 'Custo frete loja online'
      );
    END IF;
  END IF;

  INSERT INTO public."PedidoVendaPagamento" (
    "pedidoVendaId", "provider", "providerPaymentId", "status", "valor",
    "financeiroTituloId", "metadata", "criadoPor"
  ) VALUES (
    v_pedidoId, v_pag."provedor", v_pag."providerPaymentId", 'confirmado', v_pag."valor",
    v_tituloRecId,
    jsonb_build_object('prePedidoId', p_prePedidoId, 'metodoPagamento', v_pag."metodoPagamento"),
    auth.uid()
  );

  IF EXISTS (SELECT 1 FROM public."PedidoVendaStatus" WHERE "id" = v_statusPago AND "reservaEstoque" = true) THEN
    PERFORM public."reservarMaterialPedidoVenda"(v_pedidoId);
  END IF;

  UPDATE public."PrePedidoEnvio"
  SET "pedidoVendaId" = v_pedidoId, "atualizadoEm" = now()
  WHERE "prePedidoId" = p_prePedidoId;

  UPDATE public."PrePedido"
  SET "status" = 'convertido', "pedidoVendaId" = v_pedidoId, "atualizadoPor" = auth.uid()
  WHERE "id" = p_prePedidoId;

  RETURN v_pedidoId;
END;
$$;

GRANT EXECUTE ON FUNCTION public."converterPrePedidoEmPedido"(UUID) TO authenticated;
