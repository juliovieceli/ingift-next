-- Fase 2: cores, produto com N modelos, SKUs (cor/tamanho/texto), estoque/reserva no pré-pedido.

-- =============================================================
-- 1. Cor + Material.corId
-- =============================================================
CREATE TABLE IF NOT EXISTS public."Cor" (
  "id"           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "nome"         TEXT NOT NULL,
  "hex"          TEXT NOT NULL DEFAULT '#888888',
  "ativo"        BOOLEAN NOT NULL DEFAULT true,
  "ordem"        INT NOT NULL DEFAULT 0,
  "criadoEm"     TIMESTAMPTZ NOT NULL DEFAULT now(),
  "atualizadoEm" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "criadoPor"    UUID,
  "atualizadoPor" UUID
);

CREATE INDEX IF NOT EXISTS "idxCorAtivo" ON public."Cor"("ativo", "ordem");

ALTER TABLE public."Material"
  ADD COLUMN IF NOT EXISTS "corId" UUID REFERENCES public."Cor"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idxMaterialCorId" ON public."Material"("corId");

DROP TRIGGER IF EXISTS "trgCorAtualizado" ON public."Cor";
CREATE TRIGGER "trgCorAtualizado" BEFORE UPDATE ON public."Cor"
  FOR EACH ROW EXECUTE FUNCTION public."atualizarTimestamp"();

ALTER TABLE public."Cor" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Cor_admin" ON public."Cor";
CREATE POLICY "Cor_admin" ON public."Cor"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());
DROP POLICY IF EXISTS "Cor_public_select" ON public."Cor";
CREATE POLICY "Cor_public_select" ON public."Cor"
  FOR SELECT USING ("ativo" = true);

GRANT SELECT ON public."Cor" TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."Cor" TO authenticated;

-- =============================================================
-- 2. PortfolioItem: precoModelo + imagens até 10
-- =============================================================
ALTER TABLE public."PortfolioItem"
  ADD COLUMN IF NOT EXISTS "precoModelo" NUMERIC(12,2) NOT NULL DEFAULT 0;

UPDATE public."PortfolioItem"
SET "precoModelo" = COALESCE("preco", 0)
WHERE "precoModelo" = 0 AND "preco" IS NOT NULL AND "preco" > 0;

ALTER TABLE public."PortfolioItem" DROP CONSTRAINT IF EXISTS "PortfolioItem_urlsImagem_cardinalidade";
ALTER TABLE public."PortfolioItem"
  ADD CONSTRAINT "PortfolioItem_urlsImagem_cardinalidade"
  CHECK (cardinality("urlsImagem") >= 1 AND cardinality("urlsImagem") <= 10);

-- =============================================================
-- 3. PortfolioItemModelo (N modelos)
-- =============================================================
CREATE TABLE IF NOT EXISTS public."PortfolioItemModelo" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "portfolioItemId" UUID NOT NULL REFERENCES public."PortfolioItem"("id") ON DELETE CASCADE,
  "modeloId"        UUID NOT NULL REFERENCES public."ModeloPeca"("id") ON DELETE RESTRICT,
  "quantidade"      NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK ("quantidade" > 0),
  "ordem"           INT NOT NULL DEFAULT 0,
  UNIQUE ("portfolioItemId", "modeloId")
);

CREATE INDEX IF NOT EXISTS "idxPortfolioItemModeloItem" ON public."PortfolioItemModelo"("portfolioItemId");

INSERT INTO public."PortfolioItemModelo" ("portfolioItemId", "modeloId", "quantidade", "ordem")
SELECT pi."id", pi."modeloId", 1, 0
FROM public."PortfolioItem" pi
WHERE pi."modeloId" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public."PortfolioItemModelo" m WHERE m."portfolioItemId" = pi."id" AND m."modeloId" = pi."modeloId"
  );

ALTER TABLE public."PortfolioItemModelo" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "PortfolioItemModelo_admin" ON public."PortfolioItemModelo";
CREATE POLICY "PortfolioItemModelo_admin" ON public."PortfolioItemModelo"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());
GRANT SELECT, INSERT, UPDATE, DELETE ON public."PortfolioItemModelo" TO authenticated;

-- =============================================================
-- 4. Variações + SKUs
-- =============================================================
CREATE TABLE IF NOT EXISTS public."ProdutoVariacao" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "portfolioItemId" UUID NOT NULL REFERENCES public."PortfolioItem"("id") ON DELETE CASCADE,
  "tipo"            TEXT NOT NULL CHECK ("tipo" IN ('cor', 'tamanho', 'texto')),
  "rotulo"          TEXT NOT NULL,
  "obrigatorio"     BOOLEAN NOT NULL DEFAULT true,
  "ordem"           INT NOT NULL DEFAULT 0,
  "adicionalPreco"  NUMERIC(12,2) NOT NULL DEFAULT 0,
  "maxCaracteres"   INT,
  "criadoEm"        TIMESTAMPTZ NOT NULL DEFAULT now(),
  "atualizadoEm"    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public."ProdutoVariacaoOpcao" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "variacaoId"      UUID NOT NULL REFERENCES public."ProdutoVariacao"("id") ON DELETE CASCADE,
  "rotulo"          TEXT NOT NULL,
  "corId"           UUID REFERENCES public."Cor"("id") ON DELETE SET NULL,
  "adicionalPreco"  NUMERIC(12,2) NOT NULL DEFAULT 0,
  "pesoAdicionalG"  NUMERIC(10,2) NOT NULL DEFAULT 0,
  "ordem"           INT NOT NULL DEFAULT 0,
  "ativo"           BOOLEAN NOT NULL DEFAULT true,
  "exigeTexto"      BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public."ProdutoSku" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "portfolioItemId" UUID NOT NULL REFERENCES public."PortfolioItem"("id") ON DELETE CASCADE,
  "codigo"          TEXT,
  "rotulo"          TEXT NOT NULL DEFAULT 'Padrão',
  "corId"           UUID REFERENCES public."Cor"("id") ON DELETE SET NULL,
  "opcaoIds"        UUID[] NOT NULL DEFAULT '{}',
  "precoVenda"      NUMERIC(12,2),
  "estoque"         INT NOT NULL DEFAULT 0,
  "reservado"       INT NOT NULL DEFAULT 0 CHECK ("reservado" >= 0),
  "ativo"           BOOLEAN NOT NULL DEFAULT true,
  "ordem"           INT NOT NULL DEFAULT 0,
  "criadoEm"        TIMESTAMPTZ NOT NULL DEFAULT now(),
  "atualizadoEm"    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "ProdutoSku_estoque_reservado_check" CHECK ("estoque" >= 0 AND "reservado" <= "estoque" + 1000000)
);

CREATE INDEX IF NOT EXISTS "idxProdutoSkuItem" ON public."ProdutoSku"("portfolioItemId");
CREATE INDEX IF NOT EXISTS "idxProdutoSkuCor" ON public."ProdutoSku"("corId");

-- Backfill: um SKU padrão por produto a partir de estoqueDisponivel
INSERT INTO public."ProdutoSku" ("portfolioItemId", "rotulo", "estoque", "reservado", "precoVenda", "ativo", "ordem")
SELECT
  pi."id",
  'Padrão',
  COALESCE(pi."estoqueDisponivel", 0),
  0,
  pi."preco",
  true,
  0
FROM public."PortfolioItem" pi
WHERE NOT EXISTS (SELECT 1 FROM public."ProdutoSku" s WHERE s."portfolioItemId" = pi."id");

ALTER TABLE public."ProdutoVariacao" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ProdutoVariacaoOpcao" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ProdutoSku" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ProdutoVariacao_admin" ON public."ProdutoVariacao";
CREATE POLICY "ProdutoVariacao_admin" ON public."ProdutoVariacao"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());
DROP POLICY IF EXISTS "ProdutoVariacaoOpcao_admin" ON public."ProdutoVariacaoOpcao";
CREATE POLICY "ProdutoVariacaoOpcao_admin" ON public."ProdutoVariacaoOpcao"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());
DROP POLICY IF EXISTS "ProdutoSku_admin" ON public."ProdutoSku";
CREATE POLICY "ProdutoSku_admin" ON public."ProdutoSku"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

-- leitura pública de SKUs ativos de itens publicados
DROP POLICY IF EXISTS "ProdutoSku_public_select" ON public."ProdutoSku";
CREATE POLICY "ProdutoSku_public_select" ON public."ProdutoSku"
  FOR SELECT USING (
    "ativo" = true AND EXISTS (
      SELECT 1 FROM public."PortfolioItem" pi
      WHERE pi."id" = "ProdutoSku"."portfolioItemId" AND pi."publicado" = true
    )
  );

DROP POLICY IF EXISTS "ProdutoVariacao_public_select" ON public."ProdutoVariacao";
CREATE POLICY "ProdutoVariacao_public_select" ON public."ProdutoVariacao"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public."PortfolioItem" pi
      WHERE pi."id" = "ProdutoVariacao"."portfolioItemId" AND pi."publicado" = true
    )
  );

DROP POLICY IF EXISTS "ProdutoVariacaoOpcao_public_select" ON public."ProdutoVariacaoOpcao";
CREATE POLICY "ProdutoVariacaoOpcao_public_select" ON public."ProdutoVariacaoOpcao"
  FOR SELECT USING (
    "ativo" = true AND EXISTS (
      SELECT 1 FROM public."ProdutoVariacao" v
      JOIN public."PortfolioItem" pi ON pi."id" = v."portfolioItemId"
      WHERE v."id" = "ProdutoVariacaoOpcao"."variacaoId" AND pi."publicado" = true
    )
  );

GRANT SELECT ON public."ProdutoSku", public."ProdutoVariacao", public."ProdutoVariacaoOpcao" TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."ProdutoVariacao", public."ProdutoVariacaoOpcao", public."ProdutoSku" TO authenticated;

-- =============================================================
-- 5. Ledger estoque SKU + colunas no PrePedidoItem
-- =============================================================
CREATE TABLE IF NOT EXISTS public."ProdutoSkuMovimentacao" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "skuId"           UUID NOT NULL REFERENCES public."ProdutoSku"("id") ON DELETE CASCADE,
  "tipo"            TEXT NOT NULL CHECK ("tipo" IN ('reserva', 'baixa', 'libera_reserva', 'ajuste', 'reposicao')),
  "quantidade"      INT NOT NULL CHECK ("quantidade" > 0),
  "prePedidoId"     UUID REFERENCES public."PrePedido"("id") ON DELETE SET NULL,
  "pedidoVendaId"   UUID REFERENCES public."PedidoVenda"("id") ON DELETE SET NULL,
  "observacao"      TEXT,
  "criadoEm"        TIMESTAMPTZ NOT NULL DEFAULT now(),
  "criadoPor"       UUID
);

CREATE INDEX IF NOT EXISTS "idxProdutoSkuMovSku" ON public."ProdutoSkuMovimentacao"("skuId", "criadoEm");
CREATE INDEX IF NOT EXISTS "idxProdutoSkuMovPre" ON public."ProdutoSkuMovimentacao"("prePedidoId");
CREATE INDEX IF NOT EXISTS "idxProdutoSkuMovPed" ON public."ProdutoSkuMovimentacao"("pedidoVendaId");

ALTER TABLE public."ProdutoSkuMovimentacao" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ProdutoSkuMovimentacao_admin" ON public."ProdutoSkuMovimentacao";
CREATE POLICY "ProdutoSkuMovimentacao_admin" ON public."ProdutoSkuMovimentacao"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());
GRANT SELECT, INSERT ON public."ProdutoSkuMovimentacao" TO authenticated;

ALTER TABLE public."PrePedidoItem"
  ADD COLUMN IF NOT EXISTS "skuId" UUID REFERENCES public."ProdutoSku"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "textoPersonalizado" TEXT,
  ADD COLUMN IF NOT EXISTS "metadata" JSONB NOT NULL DEFAULT '{}';

-- =============================================================
-- 6. Helpers estoque SKU
-- =============================================================
CREATE OR REPLACE FUNCTION public."skuVendavel"(p_skuId UUID)
RETURNS INT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT GREATEST(COALESCE(s."estoque", 0) - COALESCE(s."reservado", 0), 0)
  FROM public."ProdutoSku" s WHERE s."id" = $1;
$$;

CREATE OR REPLACE FUNCTION public."reservarSkuPrePedido"(
  p_skuId UUID,
  p_qtd INT,
  p_prePedidoId UUID
) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_sku RECORD;
BEGIN
  IF p_qtd IS NULL OR p_qtd <= 0 THEN RAISE EXCEPTION 'Quantidade inválida'; END IF;
  SELECT * INTO v_sku FROM public."ProdutoSku" WHERE "id" = p_skuId FOR UPDATE;
  IF NOT FOUND OR NOT v_sku."ativo" THEN RAISE EXCEPTION 'SKU indisponível'; END IF;
  IF v_sku."corId" IS NOT NULL AND EXISTS (
    SELECT 1 FROM public."Cor" c WHERE c."id" = v_sku."corId" AND c."ativo" = false
  ) THEN
    RAISE EXCEPTION 'Cor do SKU está inativa';
  END IF;
  IF (v_sku."estoque" - v_sku."reservado") < p_qtd THEN
    RAISE EXCEPTION 'Estoque insuficiente (vendável %)', (v_sku."estoque" - v_sku."reservado");
  END IF;
  UPDATE public."ProdutoSku" SET "reservado" = "reservado" + p_qtd, "atualizadoEm" = now() WHERE "id" = p_skuId;
  INSERT INTO public."ProdutoSkuMovimentacao" ("skuId", "tipo", "quantidade", "prePedidoId")
  VALUES (p_skuId, 'reserva', p_qtd, p_prePedidoId);
  -- espelha estoqueDisponivel no item (soma vendável dos SKUs)
  UPDATE public."PortfolioItem" pi
  SET "estoqueDisponivel" = (
    SELECT COALESCE(SUM(GREATEST(s."estoque" - s."reservado", 0)), 0)
    FROM public."ProdutoSku" s WHERE s."portfolioItemId" = pi."id" AND s."ativo"
  ),
  "disponivelVenda" = CASE
    WHEN (
      SELECT COALESCE(SUM(GREATEST(s."estoque" - s."reservado", 0)), 0)
      FROM public."ProdutoSku" s WHERE s."portfolioItemId" = pi."id" AND s."ativo"
    ) > 0 THEN pi."disponivelVenda"
    ELSE false
  END
  WHERE pi."id" = v_sku."portfolioItemId";
END;
$$;

CREATE OR REPLACE FUNCTION public."liberarReservaSkuPrePedido"(p_prePedidoId UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_mov RECORD;
BEGIN
  FOR v_mov IN
    SELECT m.*
    FROM public."ProdutoSkuMovimentacao" m
    WHERE m."prePedidoId" = p_prePedidoId AND m."tipo" = 'reserva'
      AND NOT EXISTS (
        SELECT 1 FROM public."ProdutoSkuMovimentacao" x
        WHERE x."prePedidoId" = p_prePedidoId
          AND x."skuId" = m."skuId"
          AND x."tipo" IN ('baixa', 'libera_reserva')
          AND x."criadoEm" >= m."criadoEm"
      )
  LOOP
    UPDATE public."ProdutoSku"
    SET "reservado" = GREATEST("reservado" - v_mov."quantidade", 0), "atualizadoEm" = now()
    WHERE "id" = v_mov."skuId";
    INSERT INTO public."ProdutoSkuMovimentacao" ("skuId", "tipo", "quantidade", "prePedidoId")
    VALUES (v_mov."skuId", 'libera_reserva', v_mov."quantidade", p_prePedidoId);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public."baixarSkuPrePedidoPago"(p_prePedidoId UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_item RECORD;
DECLARE v_sku RECORD;
BEGIN
  -- idempotente: se já houve baixa para este pré-pedido, não repete
  IF EXISTS (
    SELECT 1 FROM public."ProdutoSkuMovimentacao"
    WHERE "prePedidoId" = p_prePedidoId AND "tipo" = 'baixa'
  ) THEN
    RETURN;
  END IF;

  FOR v_item IN
    SELECT * FROM public."PrePedidoItem" WHERE "prePedidoId" = p_prePedidoId
  LOOP
    IF v_item."skuId" IS NULL THEN CONTINUE; END IF;
    SELECT * INTO v_sku FROM public."ProdutoSku" WHERE "id" = v_item."skuId" FOR UPDATE;
    IF NOT FOUND THEN CONTINUE; END IF;
    UPDATE public."ProdutoSku"
    SET
      "estoque" = GREATEST("estoque" - v_item."quantidade"::INT, 0),
      "reservado" = GREATEST("reservado" - v_item."quantidade"::INT, 0),
      "atualizadoEm" = now()
    WHERE "id" = v_item."skuId";
    INSERT INTO public."ProdutoSkuMovimentacao" ("skuId", "tipo", "quantidade", "prePedidoId")
    VALUES (v_item."skuId", 'baixa', v_item."quantidade"::INT, p_prePedidoId);
    UPDATE public."PortfolioItem" pi
    SET "estoqueDisponivel" = (
      SELECT COALESCE(SUM(GREATEST(s."estoque" - s."reservado", 0)), 0)
      FROM public."ProdutoSku" s WHERE s."portfolioItemId" = pi."id" AND s."ativo"
    )
    WHERE pi."id" = v_sku."portfolioItemId";
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public."vincularBaixaSkuAoPedido"(
  p_prePedidoId UUID,
  p_pedidoVendaId UUID
) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public."ProdutoSkuMovimentacao"
  SET "pedidoVendaId" = p_pedidoVendaId
  WHERE "prePedidoId" = p_prePedidoId AND "tipo" = 'baixa' AND "pedidoVendaId" IS NULL;
END;
$$;

-- =============================================================
-- 7. Atualiza RPCs checkout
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
  v_skuId       UUID;
  v_qtd         INT;
  v_texto       TEXT;
  v_portfolio   RECORD;
  v_sku         RECORD;
  v_precoUnit   NUMERIC(12,2);
  v_old         RECORD;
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

  -- libera reservas de pré-pedidos loja anteriores cancelados
  FOR v_old IN
    SELECT "id" FROM public."PrePedido"
    WHERE "clienteId" = v_clienteId AND "origem" = 'loja' AND "status" = 'aguardando_pagamento'
  LOOP
    PERFORM public."liberarReservaSkuPrePedido"(v_old."id");
  END LOOP;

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
    v_qtd := (v_item->>'quantidade')::INT;
    v_skuId := NULLIF(v_item->>'skuId', '')::UUID;
    v_texto := NULLIF(trim(v_item->>'textoPersonalizado'), '');

    SELECT * INTO v_portfolio FROM public."PortfolioItem"
    WHERE "id" = v_pid AND "publicado" = true;
    IF NOT FOUND THEN RAISE EXCEPTION 'Item indisponível: %', v_pid; END IF;
    IF v_portfolio."pesoG" IS NULL OR v_portfolio."pesoG" <= 0 THEN
      RAISE EXCEPTION 'Produto sem peso cadastrado: %', v_portfolio."titulo";
    END IF;

    IF v_skuId IS NULL THEN
      SELECT s."id" INTO v_skuId FROM public."ProdutoSku" s
      WHERE s."portfolioItemId" = v_pid AND s."ativo" = true
      ORDER BY s."ordem", s."criadoEm" LIMIT 1;
    END IF;
    IF v_skuId IS NULL THEN RAISE EXCEPTION 'Produto sem SKU: %', v_portfolio."titulo"; END IF;

    SELECT * INTO v_sku FROM public."ProdutoSku" WHERE "id" = v_skuId AND "portfolioItemId" = v_pid;
    IF NOT FOUND OR NOT v_sku."ativo" THEN RAISE EXCEPTION 'SKU inválido para %', v_portfolio."titulo"; END IF;
    IF NOT COALESCE(v_portfolio."disponivelVenda", false) AND (v_sku."estoque" - v_sku."reservado") <= 0 THEN
      RAISE EXCEPTION 'Item esgotado: %', v_portfolio."titulo";
    END IF;
    IF v_sku."corId" IS NOT NULL AND EXISTS (
      SELECT 1 FROM public."Cor" c WHERE c."id" = v_sku."corId" AND NOT c."ativo"
    ) THEN
      RAISE EXCEPTION 'Cor indisponível para: %', v_portfolio."titulo";
    END IF;

    v_precoUnit := COALESCE(v_sku."precoVenda", v_portfolio."preco", 0);

    PERFORM public."reservarSkuPrePedido"(v_skuId, v_qtd, v_prePedidoId);

    INSERT INTO public."PrePedidoItem" (
      "prePedidoId", "descricao", "quantidade", "precoUnitario", "valorTotal",
      "portfolioItemId", "skuId", "textoPersonalizado", "metadata"
    ) VALUES (
      v_prePedidoId,
      CASE WHEN v_sku."rotulo" IS NOT NULL AND v_sku."rotulo" <> 'Padrão'
        THEN v_portfolio."titulo" || ' — ' || v_sku."rotulo"
        ELSE v_portfolio."titulo"
      END,
      v_qtd,
      v_precoUnit,
      v_precoUnit * v_qtd,
      v_pid,
      v_skuId,
      v_texto,
      jsonb_build_object('skuId', v_skuId, 'textoPersonalizado', v_texto)
    );
    v_subtotal := v_subtotal + v_precoUnit * v_qtd;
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

  PERFORM public."baixarSkuPrePedidoPago"(p_prePedidoId);

  RETURN v_pagId;
END;
$$;

-- Ao expirar checkout Stripe, liberar reserva (hook via status)
CREATE OR REPLACE FUNCTION public."marcarPrePedidoExpirado"(p_prePedidoId UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public."PrePedido"
  SET "status" = 'expirado', "atualizadoEm" = now()
  WHERE "id" = p_prePedidoId AND "status" = 'aguardando_pagamento';
  IF FOUND THEN
    PERFORM public."liberarReservaSkuPrePedido"(p_prePedidoId);
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public."marcarPrePedidoExpirado"(UUID) TO service_role;

-- View pública atualizada
DROP VIEW IF EXISTS public."PortfolioItemPublico";
CREATE VIEW public."PortfolioItemPublico"
WITH (security_invoker = on) AS
  SELECT
    pi."id",
    pi."titulo",
    pi."descricao",
    pi."urlsImagem",
    pi."slug",
    pi."preco",
    pi."precoModelo",
    pi."estoqueDisponivel",
    pi."disponivelVenda",
    pi."destaque",
    pi."ordem",
    COALESCE(
      (SELECT array_agg(pig."grupoId" ORDER BY pig."grupoId")
       FROM public."PortfolioItemGrupo" pig
       WHERE pig."itemId" = pi."id"),
      '{}'::UUID[]
    ) AS "grupoIds"
  FROM public."PortfolioItem" pi
  WHERE pi."publicado" = true;

GRANT SELECT ON public."PortfolioItemPublico" TO anon, authenticated;

DROP FUNCTION IF EXISTS public."listarItensLojaPublicos"();

CREATE OR REPLACE FUNCTION public."listarItensLojaPublicos"()
RETURNS TABLE(
  "id"                UUID,
  "titulo"            TEXT,
  "descricao"         TEXT,
  "urlsImagem"        TEXT[],
  "slug"              TEXT,
  "preco"             NUMERIC,
  "precoModelo"       NUMERIC,
  "estoqueDisponivel" INT,
  "disponivelVenda"   BOOLEAN,
  "destaque"          BOOLEAN,
  "ordem"             INT,
  "grupoIds"          UUID[]
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    pi."id",
    pi."titulo",
    pi."descricao",
    pi."urlsImagem",
    pi."slug",
    pi."preco",
    pi."precoModelo",
    pi."estoqueDisponivel",
    pi."disponivelVenda",
    pi."destaque",
    pi."ordem",
    COALESCE(
      (SELECT array_agg(pig."grupoId" ORDER BY pig."grupoId")
       FROM public."PortfolioItemGrupo" pig
       WHERE pig."itemId" = pi."id"),
      '{}'::UUID[]
    ) AS "grupoIds"
  FROM public."PortfolioItem" pi
  WHERE pi."publicado" = true
  ORDER BY pi."ordem", pi."titulo";
$$;

GRANT EXECUTE ON FUNCTION public."listarItensLojaPublicos"() TO anon, authenticated;

-- Vincula baixa ao Pedido quando pré-pedido recebe pedidoVendaId
CREATE OR REPLACE FUNCTION public."trgPrePedidoAposConverter"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW."pedidoVendaId" IS NOT NULL AND (OLD."pedidoVendaId" IS NULL) THEN
    PERFORM public."vincularBaixaSkuAoPedido"(NEW."id", NEW."pedidoVendaId");
  END IF;
  IF NEW."status" IN ('cancelado', 'expirado') AND OLD."status" = 'aguardando_pagamento' THEN
    PERFORM public."liberarReservaSkuPrePedido"(NEW."id");
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trgPrePedidoAposConverter" ON public."PrePedido";
CREATE TRIGGER "trgPrePedidoAposConverter"
  AFTER UPDATE ON public."PrePedido"
  FOR EACH ROW EXECUTE FUNCTION public."trgPrePedidoAposConverter"();

ALTER TABLE public."ProdutoSku"
  ADD COLUMN IF NOT EXISTS "exigeTexto" BOOLEAN NOT NULL DEFAULT false;
