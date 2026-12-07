-- Pré-pedido generalizado (loja + marketplace), checkout, pagamento gateway e frete.

-- =============================================================
-- 1. Renomear tabelas existentes
-- =============================================================
ALTER TABLE public."PrePedidoMarketplace" RENAME TO "PrePedido";
ALTER TABLE public."PrePedidoMarketplaceItem" RENAME TO "PrePedidoItem";

ALTER TABLE public."PrePedidoItem"
  RENAME COLUMN "prePedidoMarketplaceId" TO "prePedidoId";

ALTER TABLE public."PedidoVenda"
  RENAME COLUMN "prePedidoMarketplaceId" TO "prePedidoId";

ALTER INDEX IF EXISTS "uq_pre_pedido_marketplace_externo"
  RENAME TO "uq_pre_pedido_externo";
ALTER INDEX IF EXISTS "idxPrePedidoMarketplaceStatus" RENAME TO "idxPrePedidoStatus";
ALTER INDEX IF EXISTS "idxPrePedidoMarketplacePedido" RENAME TO "idxPrePedidoPedido";
ALTER INDEX IF EXISTS "idxPrePedidoMarketplaceItemPre" RENAME TO "idxPrePedidoItemPre";

ALTER TABLE public."PedidoVenda" DROP CONSTRAINT IF EXISTS "fk_pedido_venda_pre_pedido";
ALTER TABLE public."PedidoVenda"
  ADD CONSTRAINT "fk_pedido_venda_pre_pedido"
  FOREIGN KEY ("prePedidoId") REFERENCES public."PrePedido"("id");

DROP TRIGGER IF EXISTS "trgPrePedidoMarketplaceAtualizado" ON public."PrePedido";
CREATE TRIGGER "trgPrePedidoAtualizado" BEFORE UPDATE ON public."PrePedido"
  FOR EACH ROW EXECUTE FUNCTION public."atualizarTimestamp"();

-- =============================================================
-- 2. Colunas PrePedido + PortfolioItem + SistemaConfiguracao
-- =============================================================
ALTER TABLE public."PrePedido"
  ADD COLUMN IF NOT EXISTS "origem" TEXT NOT NULL DEFAULT 'marketplace',
  ADD COLUMN IF NOT EXISTS "subtotal" NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "valorFrete" NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "numeroSequencial" SERIAL;

UPDATE public."PrePedido" SET "origem" = 'marketplace' WHERE "origem" IS NULL;

ALTER TABLE public."PrePedido" DROP CONSTRAINT IF EXISTS "PrePedidoMarketplace_status_check";
ALTER TABLE public."PrePedido" DROP CONSTRAINT IF EXISTS "PrePedido_status_check";
ALTER TABLE public."PrePedido"
  ADD CONSTRAINT "PrePedido_status_check"
  CHECK ("status" IN (
    'pendente', 'aceito', 'recusado',
    'aguardando_pagamento', 'pedido_pago', 'convertido', 'cancelado', 'expirado'
  ));

ALTER TABLE public."PrePedido" DROP CONSTRAINT IF EXISTS "PrePedido_origem_check";
ALTER TABLE public."PrePedido"
  ADD CONSTRAINT "PrePedido_origem_check"
  CHECK ("origem" IN ('marketplace', 'loja'));

ALTER TABLE public."PortfolioItem"
  ADD COLUMN IF NOT EXISTS "pesoG" NUMERIC(10,2);

ALTER TABLE public."SistemaConfiguracao"
  ADD COLUMN IF NOT EXISTS "cepOrigem" TEXT,
  ADD COLUMN IF NOT EXISTS "pacotePadraoComprimentoCm" NUMERIC(6,2) NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS "pacotePadraoLarguraCm" NUMERIC(6,2) NOT NULL DEFAULT 19,
  ADD COLUMN IF NOT EXISTS "pacotePadraoAlturaCm" NUMERIC(6,2) NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS "pacotePadraoPesoMinimoG" NUMERIC(10,2) NOT NULL DEFAULT 300;

-- =============================================================
-- 3. Catálogo pagamento + tabelas checkout/envio
-- =============================================================
CREATE TABLE IF NOT EXISTS public."PagamentoProvedor" (
  "codigo" TEXT PRIMARY KEY,
  "nome"   TEXT NOT NULL,
  "ativo"  BOOLEAN NOT NULL DEFAULT true
);

INSERT INTO public."PagamentoProvedor" ("codigo", "nome") VALUES
  ('stripe', 'Stripe'),
  ('asaas', 'Asaas'),
  ('marketplace', 'Marketplace'),
  ('manual', 'Manual')
ON CONFLICT ("codigo") DO NOTHING;

CREATE TABLE IF NOT EXISTS public."PrePedidoPagamento" (
  "id"                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "prePedidoId"         UUID NOT NULL REFERENCES public."PrePedido"("id") ON DELETE CASCADE,
  "provedor"            TEXT NOT NULL REFERENCES public."PagamentoProvedor"("codigo"),
  "metodoPagamento"     TEXT,
  "providerCheckoutId"  TEXT,
  "providerPaymentId"   TEXT,
  "status"              TEXT NOT NULL DEFAULT 'criado'
                          CHECK ("status" IN ('criado', 'aguardando', 'pago', 'expirado', 'falhou', 'cancelado')),
  "valor"               NUMERIC(12,2) NOT NULL CHECK ("valor" > 0),
  "metadata"            JSONB NOT NULL DEFAULT '{}',
  "criadoEm"            TIMESTAMPTZ NOT NULL DEFAULT now(),
  "atualizadoEm"        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idxPrePedidoPagamentoPrePedido"
  ON public."PrePedidoPagamento"("prePedidoId");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_pre_pedido_pagamento_checkout"
  ON public."PrePedidoPagamento"("provedor", "providerCheckoutId")
  WHERE "providerCheckoutId" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "uq_pre_pedido_pagamento_payment"
  ON public."PrePedidoPagamento"("provedor", "providerPaymentId")
  WHERE "providerPaymentId" IS NOT NULL;

CREATE TABLE IF NOT EXISTS public."PrePedidoEnvio" (
  "id"               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "prePedidoId"      UUID NOT NULL UNIQUE REFERENCES public."PrePedido"("id") ON DELETE CASCADE,
  "pedidoVendaId"    UUID REFERENCES public."PedidoVenda"("id"),
  "provedor"         TEXT NOT NULL DEFAULT 'superfrete',
  "cepOrigem"        TEXT,
  "cepDestino"       TEXT,
  "opcoesCotacao"    JSONB NOT NULL DEFAULT '[]',
  "opcaoSelecionada" JSONB,
  "transportadora"   TEXT,
  "servicoCodigo"    TEXT,
  "prazoDias"        INT,
  "valorFrete"       NUMERIC(12,2) NOT NULL DEFAULT 0,
  "status"           TEXT NOT NULL DEFAULT 'cotado'
                       CHECK ("status" IN ('cotado', 'selecionado', 'etiqueta_emitida', 'postado', 'em_transito', 'entregue', 'cancelado')),
  "providerEnvioId"  TEXT,
  "codigoRastreio"   TEXT,
  "metadata"         JSONB NOT NULL DEFAULT '{}',
  "criadoEm"         TIMESTAMPTZ NOT NULL DEFAULT now(),
  "atualizadoEm"     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public."PrePedidoEnvioEvento" (
  "id"               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "prePedidoEnvioId" UUID NOT NULL REFERENCES public."PrePedidoEnvio"("id") ON DELETE CASCADE,
  "origem"           TEXT NOT NULL,
  "tipo"             TEXT NOT NULL,
  "descricao"        TEXT,
  "ocorridoEm"       TIMESTAMPTZ NOT NULL DEFAULT now(),
  "payload"          JSONB NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS public."PagamentoWebhookEvento" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "provedor"        TEXT NOT NULL,
  "providerEventId" TEXT NOT NULL,
  "tipo"            TEXT NOT NULL,
  "payload"         JSONB NOT NULL DEFAULT '{}',
  "processadoEm"    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("provedor", "providerEventId")
);

CREATE TABLE IF NOT EXISTS public."FreteWebhookEvento" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "provedor"        TEXT NOT NULL,
  "providerEventId" TEXT NOT NULL,
  "tipo"            TEXT NOT NULL,
  "payload"         JSONB NOT NULL DEFAULT '{}',
  "processadoEm"    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("provedor", "providerEventId")
);

ALTER TABLE public."PedidoVendaPagamento" DROP CONSTRAINT IF EXISTS "PedidoVendaPagamento_provider_check";
ALTER TABLE public."PedidoVendaPagamento"
  ADD CONSTRAINT "PedidoVendaPagamento_provider_check"
  CHECK ("provider" IN ('stripe', 'asaas', 'manual', 'marketplace'));

-- =============================================================
-- 4. RPCs marketplace (atualizados para nomes novos)
-- =============================================================
CREATE OR REPLACE FUNCTION public."aceitarPrePedidoMarketplace"(
  p_prePedidoId UUID,
  p_clienteId   UUID DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pre        RECORD;
  v_item       RECORD;
  v_clienteId  UUID;
  v_statusPago UUID;
  v_pedidoId   UUID;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT * INTO v_pre FROM public."PrePedido" WHERE "id" = p_prePedidoId FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pré-pedido não encontrado'; END IF;
  IF v_pre."origem" <> 'marketplace' THEN
    RAISE EXCEPTION 'Use converterPrePedidoEmPedido para pré-pedidos da loja';
  END IF;
  IF v_pre."status" <> 'pendente' THEN
    RAISE EXCEPTION 'Pré-pedido não está pendente (status atual: %)', v_pre."status";
  END IF;
  IF v_pre."pedidoVendaId" IS NOT NULL THEN
    RAISE EXCEPTION 'Pré-pedido já vinculado a um pedido de venda';
  END IF;

  IF p_clienteId IS NOT NULL THEN
    SELECT "id" INTO v_clienteId FROM public."Cliente" WHERE "id" = p_clienteId;
    IF NOT FOUND THEN RAISE EXCEPTION 'Cliente informado não encontrado'; END IF;
  ELSIF v_pre."clienteId" IS NOT NULL THEN
    v_clienteId := v_pre."clienteId";
  ELSE
    INSERT INTO public."Cliente" (
      "nome", "email", "telefone", "documento", "endereco", "criadoPor"
    ) VALUES (
      COALESCE(NULLIF(trim(v_pre."nomeComprador"), ''), 'Comprador marketplace'),
      v_pre."emailComprador",
      v_pre."telefoneComprador",
      v_pre."documentoComprador",
      NULLIF(v_pre."enderecoEntrega"::text, '{}'),
      auth.uid()
    )
    RETURNING "id" INTO v_clienteId;
  END IF;

  SELECT "id" INTO v_statusPago
  FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'pago' AND "ativo" = true LIMIT 1;
  IF v_statusPago IS NULL THEN RAISE EXCEPTION 'Status pago não encontrado'; END IF;

  INSERT INTO public."PedidoVenda" (
    "clienteId", "statusPedidoVendaId", "origem", "prePedidoId",
    "custoSubtotal", "precoSubtotal", "valorFrete", "valorDesconto", "precoTotal",
    "enderecoEntrega", "observacoes", "criadoPor"
  ) VALUES (
    v_clienteId, v_statusPago, 'marketplace', p_prePedidoId,
    0, v_pre."valorTotal", 0, 0, v_pre."valorTotal",
    COALESCE(v_pre."enderecoEntrega", '{}'::jsonb),
    COALESCE(v_pre."observacoes", 'Marketplace: ' || v_pre."marketplace"),
    auth.uid()
  )
  RETURNING "id" INTO v_pedidoId;

  FOR v_item IN
    SELECT * FROM public."PrePedidoItem"
    WHERE "prePedidoId" = p_prePedidoId
    ORDER BY "ordem", "criadoEm"
  LOOP
    INSERT INTO public."PedidoVendaItem" (
      "pedidoVendaId", "tipo", "descricao", "quantidade",
      "custoUnitario", "precoUnitario", "valorTotal",
      "portfolioItemId", "ordem"
    ) VALUES (
      v_pedidoId,
      CASE WHEN v_item."portfolioItemId" IS NOT NULL THEN 'portfolio' ELSE 'peca' END,
      v_item."descricao", v_item."quantidade", 0,
      v_item."precoUnitario", v_item."valorTotal",
      v_item."portfolioItemId", COALESCE(v_item."ordem", 0)
    );
  END LOOP;

  IF v_pre."valorTotal" > 0 THEN
    INSERT INTO public."PedidoVendaPagamento" (
      "pedidoVendaId", "provider", "providerPaymentId", "status", "valor", "metadata", "criadoPor"
    ) VALUES (
      v_pedidoId, 'marketplace', v_pre."idExterno", 'confirmado', v_pre."valorTotal",
      jsonb_build_object('marketplace', v_pre."marketplace", 'prePedidoId', p_prePedidoId),
      auth.uid()
    );
  END IF;

  IF EXISTS (
    SELECT 1 FROM public."PedidoVendaStatus"
    WHERE "id" = v_statusPago AND "reservaEstoque" = true
  ) THEN
    PERFORM public."reservarMaterialPedidoVenda"(v_pedidoId);
  END IF;

  UPDATE public."PrePedido"
  SET "status" = 'aceito', "pedidoVendaId" = v_pedidoId, "clienteId" = v_clienteId, "atualizadoPor" = auth.uid()
  WHERE "id" = p_prePedidoId;

  RETURN v_pedidoId;
END;
$$;

CREATE OR REPLACE FUNCTION public."recusarPrePedidoMarketplace"(
  p_prePedidoId UUID,
  p_motivo      TEXT DEFAULT NULL
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pre RECORD;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  SELECT * INTO v_pre FROM public."PrePedido" WHERE "id" = p_prePedidoId FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pré-pedido não encontrado'; END IF;
  IF v_pre."origem" <> 'marketplace' THEN RAISE EXCEPTION 'Só marketplace pode ser recusado'; END IF;
  IF v_pre."status" <> 'pendente' THEN RAISE EXCEPTION 'Só é possível recusar pré-pedidos pendentes'; END IF;
  UPDATE public."PrePedido"
  SET "status" = 'recusado',
      "observacoes" = CASE WHEN p_motivo IS NOT NULL AND length(trim(p_motivo)) > 0
        THEN COALESCE("observacoes" || E'\n', '') || trim(p_motivo) ELSE "observacoes" END,
      "atualizadoPor" = auth.uid()
  WHERE "id" = p_prePedidoId;
END;
$$;

-- =============================================================
-- 5. RPC criarPrePedidoLoja
-- =============================================================
CREATE OR REPLACE FUNCTION public."criarPrePedidoLoja"(
  p_sessionId         TEXT,
  p_userId            UUID,
  p_enderecoEntrega   JSONB,
  p_documento         TEXT,
  p_telefone          TEXT,
  p_salvarEndereco    BOOLEAN DEFAULT false,
  p_freteSelecionado  JSONB DEFAULT '{}',
  p_metodoPagamento   TEXT DEFAULT 'cartao_credito',
  p_valorFrete        NUMERIC DEFAULT 0,
  p_provedor          TEXT DEFAULT 'stripe'
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_carrinho    RECORD;
  v_clienteId   UUID;
  v_prePedidoId UUID;
  v_subtotal    NUMERIC(12,2) := 0;
  v_total       NUMERIC(12,2);
  v_item        JSONB;
  v_pid         UUID;
  v_qtd         NUMERIC;
  v_portfolio   RECORD;
BEGIN
  IF NOT public."ehCliente"() AND auth.uid() IS DISTINCT FROM p_userId THEN
    RAISE EXCEPTION 'Não autorizado';
  END IF;
  IF p_documento IS NULL OR length(trim(p_documento)) = 0 THEN
    RAISE EXCEPTION 'CPF/CNPJ é obrigatório';
  END IF;
  IF p_telefone IS NULL OR length(trim(p_telefone)) = 0 THEN
    RAISE EXCEPTION 'Telefone é obrigatório';
  END IF;
  IF p_valorFrete IS NULL OR p_valorFrete < 0 THEN
    RAISE EXCEPTION 'Valor de frete inválido';
  END IF;

  SELECT c."id" INTO v_clienteId FROM public."Cliente" c WHERE c."authUserId" = p_userId LIMIT 1;
  IF v_clienteId IS NULL THEN RAISE EXCEPTION 'Cliente não encontrado'; END IF;

  UPDATE public."Cliente"
  SET "documento" = trim(p_documento),
      "telefone" = trim(p_telefone),
      "enderecoEntrega" = CASE WHEN p_salvarEndereco THEN p_enderecoEntrega ELSE "enderecoEntrega" END,
      "atualizadoEm" = now()
  WHERE "id" = v_clienteId;

  SELECT * INTO v_carrinho FROM public."CarrinhoLoja" WHERE "sessionId" = p_sessionId;
  IF NOT FOUND OR jsonb_array_length(v_carrinho."itens") = 0 THEN
    RAISE EXCEPTION 'Carrinho vazio';
  END IF;

  UPDATE public."PrePedido"
  SET "status" = 'cancelado', "atualizadoEm" = now()
  WHERE "clienteId" = v_clienteId AND "origem" = 'loja' AND "status" = 'aguardando_pagamento';

  INSERT INTO public."PrePedido" (
    "marketplace", "origem", "clienteId", "status",
    "subtotal", "valorFrete", "valorTotal", "enderecoEntrega", "criadoPor"
  ) VALUES (
    'loja', 'loja', v_clienteId, 'aguardando_pagamento',
    0, p_valorFrete, 0, COALESCE(p_enderecoEntrega, '{}'::jsonb), p_userId
  )
  RETURNING "id" INTO v_prePedidoId;

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_carrinho."itens")
  LOOP
    v_pid := (v_item->>'portfolioItemId')::UUID;
    v_qtd := (v_item->>'quantidade')::NUMERIC;
    SELECT * INTO v_portfolio FROM public."PortfolioItem"
    WHERE "id" = v_pid AND "disponivelVenda" = true AND "publicado" = true;
    IF NOT FOUND THEN RAISE EXCEPTION 'Item indisponível: %', v_pid; END IF;
    IF v_portfolio."pesoG" IS NULL OR v_portfolio."pesoG" <= 0 THEN
      RAISE EXCEPTION 'Produto sem peso cadastrado: %', v_portfolio."titulo";
    END IF;
    IF v_portfolio."estoqueDisponivel" IS NOT NULL AND v_portfolio."estoqueDisponivel" < v_qtd THEN
      RAISE EXCEPTION 'Estoque insuficiente para: %', v_portfolio."titulo";
    END IF;
    INSERT INTO public."PrePedidoItem" (
      "prePedidoId", "descricao", "quantidade", "precoUnitario", "valorTotal", "portfolioItemId"
    ) VALUES (
      v_prePedidoId, v_portfolio."titulo", v_qtd,
      v_portfolio."preco", v_portfolio."preco" * v_qtd, v_pid
    );
    v_subtotal := v_subtotal + v_portfolio."preco" * v_qtd;
  END LOOP;

  v_total := v_subtotal + p_valorFrete;
  UPDATE public."PrePedido"
  SET "subtotal" = v_subtotal, "valorTotal" = v_total
  WHERE "id" = v_prePedidoId;

  INSERT INTO public."PrePedidoEnvio" (
    "prePedidoId", "cepDestino", "opcaoSelecionada", "transportadora",
    "servicoCodigo", "prazoDias", "valorFrete", "status", "metadata"
  ) VALUES (
    v_prePedidoId,
    NULLIF(trim(p_enderecoEntrega->>'cep'), ''),
    p_freteSelecionado,
    p_freteSelecionado->>'company',
    p_freteSelecionado->>'id',
    NULLIF(p_freteSelecionado->>'delivery_time', '')::INT,
    p_valorFrete,
    'selecionado',
    jsonb_build_object('freteSelecionado', p_freteSelecionado)
  );

  INSERT INTO public."PrePedidoPagamento" (
    "prePedidoId", "provedor", "metodoPagamento", "status", "valor"
  ) VALUES (
    v_prePedidoId, p_provedor, p_metodoPagamento, 'criado', v_total
  );

  UPDATE public."CarrinhoLoja" SET "itens" = '[]'::jsonb WHERE "sessionId" = p_sessionId;
  RETURN v_prePedidoId;
END;
$$;

-- =============================================================
-- 6. RPCs pagamento webhook
-- =============================================================
CREATE OR REPLACE FUNCTION public."registrarCheckoutPagamento"(
  p_prePedidoId        UUID,
  p_providerCheckoutId TEXT,
  p_metadata           JSONB DEFAULT '{}'
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pagId UUID;
BEGIN
  UPDATE public."PrePedidoPagamento"
  SET "providerCheckoutId" = p_providerCheckoutId,
      "status" = 'aguardando',
      "metadata" = COALESCE("metadata", '{}'::jsonb) || COALESCE(p_metadata, '{}'::jsonb),
      "atualizadoEm" = now()
  WHERE "prePedidoId" = p_prePedidoId AND "status" IN ('criado', 'aguardando')
  RETURNING "id" INTO v_pagId;
  IF v_pagId IS NULL THEN RAISE EXCEPTION 'Pagamento não encontrado para pré-pedido'; END IF;
  RETURN v_pagId;
END;
$$;

CREATE OR REPLACE FUNCTION public."confirmarPagamentoPrePedido"(
  p_prePedidoId       UUID,
  p_provedor          TEXT,
  p_providerPaymentId TEXT,
  p_metadata          JSONB DEFAULT '{}'
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pre   RECORD;
  v_pagId UUID;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public."PrePedidoPagamento"
    WHERE "provedor" = p_provedor AND "providerPaymentId" = p_providerPaymentId AND "status" = 'pago'
  ) THEN
    SELECT "id" INTO v_pagId FROM public."PrePedidoPagamento"
    WHERE "provedor" = p_provedor AND "providerPaymentId" = p_providerPaymentId LIMIT 1;
    RETURN v_pagId;
  END IF;

  SELECT * INTO v_pre FROM public."PrePedido" WHERE "id" = p_prePedidoId FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pré-pedido não encontrado'; END IF;

  UPDATE public."PrePedidoPagamento"
  SET "providerPaymentId" = p_providerPaymentId,
      "status" = 'pago',
      "metadata" = COALESCE("metadata", '{}'::jsonb) || COALESCE(p_metadata, '{}'::jsonb),
      "atualizadoEm" = now()
  WHERE "prePedidoId" = p_prePedidoId
  RETURNING "id" INTO v_pagId;

  UPDATE public."PrePedido"
  SET "status" = 'pedido_pago', "atualizadoEm" = now()
  WHERE "id" = p_prePedidoId;

  RETURN v_pagId;
END;
$$;

CREATE OR REPLACE FUNCTION public."confirmarPagamentoStripe"(
  p_pedidoVendaId     UUID,
  p_providerPaymentId TEXT,
  p_metadata          JSONB DEFAULT '{}'
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_prePedidoId UUID;
BEGIN
  v_prePedidoId := (p_metadata->>'prePedidoId')::UUID;
  IF v_prePedidoId IS NULL THEN
    RAISE EXCEPTION 'prePedidoId ausente no metadata do webhook Stripe';
  END IF;
  RETURN public."confirmarPagamentoPrePedido"(v_prePedidoId, 'stripe', p_providerPaymentId, p_metadata);
END;
$$;

-- =============================================================
-- 7. RPC converterPrePedidoEmPedido (triagem loja)
-- =============================================================
CREATE OR REPLACE FUNCTION public."converterPrePedidoEmPedido"(
  p_prePedidoId UUID
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pre           RECORD;
  v_item          RECORD;
  v_pag           RECORD;
  v_envio         RECORD;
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
    RAISE EXCEPTION 'Pré-pedido deve estar com status pedido_pago (atual: %)', v_pre."status";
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
  IF NOT FOUND THEN RAISE EXCEPTION 'Pagamento confirmado não encontrado'; END IF;

  SELECT * INTO v_cfg FROM public."SistemaConfiguracao" WHERE "id" = 1;
  IF v_cfg."pedidoFechamentoContaCaixaId" IS NULL OR v_cfg."pedidoFechamentoPlanoReceitaId" IS NULL THEN
    RAISE EXCEPTION 'Configure conta caixa e plano de receita em Configurações';
  END IF;

  SELECT "id" INTO v_statusPago FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'pago' AND "ativo" = true LIMIT 1;

  INSERT INTO public."PedidoVenda" (
    "clienteId", "statusPedidoVendaId", "origem", "prePedidoId",
    "precoSubtotal", "valorFrete", "precoTotal", "enderecoEntrega", "criadoPor"
  ) VALUES (
    v_pre."clienteId", v_statusPago, 'loja', p_prePedidoId,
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

-- =============================================================
-- 8. RLS cliente para PrePedido
-- =============================================================
DROP POLICY IF EXISTS "PrePedidoMarketplace_admin" ON public."PrePedido";
DROP POLICY IF EXISTS "PrePedidoMarketplaceItem_admin" ON public."PrePedidoItem";
DROP POLICY IF EXISTS "PrePedido_admin" ON public."PrePedido";
DROP POLICY IF EXISTS "PrePedidoItem_admin" ON public."PrePedidoItem";

CREATE POLICY "PrePedido_admin" ON public."PrePedido"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

CREATE POLICY "PrePedidoItem_admin" ON public."PrePedidoItem"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

CREATE POLICY "PrePedido_cliente_select" ON public."PrePedido"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public."Cliente" c
      WHERE c."id" = "PrePedido"."clienteId" AND c."authUserId" = auth.uid()
    )
  );

CREATE POLICY "PrePedidoItem_cliente_select" ON public."PrePedidoItem"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public."PrePedido" pp
      JOIN public."Cliente" c ON c."id" = pp."clienteId"
      WHERE pp."id" = "PrePedidoItem"."prePedidoId" AND c."authUserId" = auth.uid()
    )
  );

CREATE POLICY "PrePedidoEnvio_cliente_select" ON public."PrePedidoEnvio"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public."PrePedido" pp
      JOIN public."Cliente" c ON c."id" = pp."clienteId"
      WHERE pp."id" = "PrePedidoEnvio"."prePedidoId" AND c."authUserId" = auth.uid()
    )
  );

CREATE POLICY "PrePedidoPagamento_cliente_select" ON public."PrePedidoPagamento"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public."PrePedido" pp
      JOIN public."Cliente" c ON c."id" = pp."clienteId"
      WHERE pp."id" = "PrePedidoPagamento"."prePedidoId" AND c."authUserId" = auth.uid()
    )
  );

ALTER TABLE public."PrePedidoEnvio" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PrePedidoPagamento" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PrePedidoEnvioEvento" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "PrePedidoEnvio_admin" ON public."PrePedidoEnvio"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());
CREATE POLICY "PrePedidoPagamento_admin" ON public."PrePedidoPagamento"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());
CREATE POLICY "PrePedidoEnvioEvento_admin" ON public."PrePedidoEnvioEvento"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());
CREATE POLICY "PrePedidoEnvioEvento_cliente_select" ON public."PrePedidoEnvioEvento"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public."PrePedidoEnvio" e
      JOIN public."PrePedido" pp ON pp."id" = e."prePedidoId"
      JOIN public."Cliente" c ON c."id" = pp."clienteId"
      WHERE e."id" = "PrePedidoEnvioEvento"."prePedidoEnvioId" AND c."authUserId" = auth.uid()
    )
  );

GRANT SELECT ON public."PrePedidoEnvio" TO authenticated;
GRANT SELECT ON public."PrePedidoPagamento" TO authenticated;
GRANT SELECT ON public."PrePedidoEnvioEvento" TO authenticated;

GRANT EXECUTE ON FUNCTION public."criarPrePedidoLoja"(TEXT, UUID, JSONB, TEXT, TEXT, BOOLEAN, JSONB, TEXT, NUMERIC, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public."registrarCheckoutPagamento"(UUID, TEXT, JSONB) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public."confirmarPagamentoPrePedido"(UUID, TEXT, TEXT, JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public."converterPrePedidoEmPedido"(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
