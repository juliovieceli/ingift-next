-- Pré-pedidos de marketplace (inbox) → aceite gera PedidoVenda.

-- =============================================================
-- 1. TABELAS
-- =============================================================
CREATE TABLE IF NOT EXISTS public."PrePedidoMarketplace" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "marketplace"     TEXT NOT NULL,
  "idExterno"       TEXT,
  "nomeComprador"   TEXT,
  "emailComprador"  TEXT,
  "telefoneComprador" TEXT,
  "documentoComprador" TEXT,
  "enderecoEntrega" JSONB NOT NULL DEFAULT '{}',
  "payloadJson"     JSONB NOT NULL DEFAULT '{}',
  "status"          TEXT NOT NULL DEFAULT 'pendente'
                      CHECK ("status" IN ('pendente', 'aceito', 'recusado')),
  "pedidoVendaId"   UUID REFERENCES public."PedidoVenda"("id"),
  "clienteId"       UUID REFERENCES public."Cliente"("id"),
  "valorTotal"      NUMERIC(12,2) NOT NULL DEFAULT 0,
  "observacoes"     TEXT,
  "criadoEm"        TIMESTAMPTZ NOT NULL DEFAULT now(),
  "atualizadoEm"    TIMESTAMPTZ NOT NULL DEFAULT now(),
  "criadoPor"       UUID REFERENCES public."Perfil"("id"),
  "atualizadoPor"   UUID REFERENCES public."Perfil"("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_pre_pedido_marketplace_externo"
  ON public."PrePedidoMarketplace"("marketplace", "idExterno")
  WHERE "idExterno" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idxPrePedidoMarketplaceStatus" ON public."PrePedidoMarketplace"("status");
CREATE INDEX IF NOT EXISTS "idxPrePedidoMarketplacePedido"  ON public."PrePedidoMarketplace"("pedidoVendaId");

CREATE TABLE IF NOT EXISTS public."PrePedidoMarketplaceItem" (
  "id"                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "prePedidoMarketplaceId" UUID NOT NULL REFERENCES public."PrePedidoMarketplace"("id") ON DELETE CASCADE,
  "descricao"              TEXT NOT NULL,
  "quantidade"             NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK ("quantidade" > 0),
  "precoUnitario"          NUMERIC(12,2) NOT NULL DEFAULT 0,
  "valorTotal"             NUMERIC(12,2) NOT NULL DEFAULT 0,
  "idExterno"              TEXT,
  "portfolioItemId"        UUID REFERENCES public."PortfolioItem"("id"),
  "metadata"               JSONB NOT NULL DEFAULT '{}',
  "ordem"                  INT NOT NULL DEFAULT 0,
  "criadoEm"               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idxPrePedidoMarketplaceItemPre"
  ON public."PrePedidoMarketplaceItem"("prePedidoMarketplaceId");

-- FK circular: PedidoVenda.prePedidoMarketplaceId → PrePedidoMarketplace
ALTER TABLE public."PedidoVenda"
  DROP CONSTRAINT IF EXISTS "fk_pedido_venda_pre_pedido";
ALTER TABLE public."PedidoVenda"
  ADD CONSTRAINT "fk_pedido_venda_pre_pedido"
  FOREIGN KEY ("prePedidoMarketplaceId") REFERENCES public."PrePedidoMarketplace"("id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_pedido_venda_pre_pedido"
  ON public."PedidoVenda"("prePedidoMarketplaceId")
  WHERE "prePedidoMarketplaceId" IS NOT NULL;

DROP TRIGGER IF EXISTS "trgPrePedidoMarketplaceAtualizado" ON public."PrePedidoMarketplace";
CREATE TRIGGER "trgPrePedidoMarketplaceAtualizado" BEFORE UPDATE ON public."PrePedidoMarketplace"
  FOR EACH ROW EXECUTE FUNCTION public."atualizarTimestamp"();

-- =============================================================
-- 2. RPCs
-- =============================================================

-- Aceitar pré-pedido: cria/usa Cliente, cria PedidoVenda (status pago) e itens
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

  SELECT * INTO v_pre FROM public."PrePedidoMarketplace" WHERE "id" = p_prePedidoId FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pré-pedido não encontrado'; END IF;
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
  WHERE "codigo" = 'pago' AND "ativo" = true
  LIMIT 1;
  IF v_statusPago IS NULL THEN
    RAISE EXCEPTION 'Status pago não encontrado';
  END IF;

  INSERT INTO public."PedidoVenda" (
    "clienteId", "statusPedidoVendaId", "origem", "prePedidoMarketplaceId",
    "custoSubtotal", "precoSubtotal", "valorFrete", "valorDesconto", "precoTotal",
    "enderecoEntrega", "observacoes", "criadoPor"
  ) VALUES (
    v_clienteId,
    v_statusPago,
    'marketplace',
    p_prePedidoId,
    0,
    v_pre."valorTotal",
    0,
    0,
    v_pre."valorTotal",
    COALESCE(v_pre."enderecoEntrega", '{}'::jsonb),
    COALESCE(v_pre."observacoes", 'Marketplace: ' || v_pre."marketplace"),
    auth.uid()
  )
  RETURNING "id" INTO v_pedidoId;

  FOR v_item IN
    SELECT * FROM public."PrePedidoMarketplaceItem"
    WHERE "prePedidoMarketplaceId" = p_prePedidoId
    ORDER BY "ordem", "criadoEm"
  LOOP
    INSERT INTO public."PedidoVendaItem" (
      "pedidoVendaId", "tipo", "descricao", "quantidade",
      "custoUnitario", "precoUnitario", "valorTotal",
      "portfolioItemId", "ordem"
    ) VALUES (
      v_pedidoId,
      CASE WHEN v_item."portfolioItemId" IS NOT NULL THEN 'portfolio' ELSE 'peca' END,
      v_item."descricao",
      v_item."quantidade",
      0,
      v_item."precoUnitario",
      v_item."valorTotal",
      v_item."portfolioItemId",
      COALESCE(v_item."ordem", 0)
    );
  END LOOP;

  -- Pagamento marketplace (já recebido na plataforma)
  IF v_pre."valorTotal" > 0 THEN
    INSERT INTO public."PedidoVendaPagamento" (
      "pedidoVendaId", "provider", "providerPaymentId", "status", "valor",
      "metadata", "criadoPor"
    ) VALUES (
      v_pedidoId,
      'marketplace',
      v_pre."idExterno",
      'confirmado',
      v_pre."valorTotal",
      jsonb_build_object(
        'marketplace', v_pre."marketplace",
        'prePedidoMarketplaceId', p_prePedidoId
      ),
      auth.uid()
    );
  END IF;

  -- Reserva de estoque (status pago tem reservaEstoque; trigger só age em UPDATE)
  IF EXISTS (
    SELECT 1 FROM public."PedidoVendaStatus"
    WHERE "id" = v_statusPago AND "reservaEstoque" = true
  ) THEN
    PERFORM public."reservarMaterialPedidoVenda"(v_pedidoId);
  END IF;

  UPDATE public."PrePedidoMarketplace"
  SET
    "status" = 'aceito',
    "pedidoVendaId" = v_pedidoId,
    "clienteId" = v_clienteId,
    "atualizadoPor" = auth.uid()
  WHERE "id" = p_prePedidoId;

  RETURN v_pedidoId;
END;
$$;

CREATE OR REPLACE FUNCTION public."recusarPrePedidoMarketplace"(
  p_prePedidoId UUID,
  p_motivo      TEXT DEFAULT NULL
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pre RECORD;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT * INTO v_pre FROM public."PrePedidoMarketplace" WHERE "id" = p_prePedidoId FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pré-pedido não encontrado'; END IF;
  IF v_pre."status" <> 'pendente' THEN
    RAISE EXCEPTION 'Só é possível recusar pré-pedidos pendentes';
  END IF;

  UPDATE public."PrePedidoMarketplace"
  SET
    "status" = 'recusado',
    "observacoes" = CASE
      WHEN p_motivo IS NOT NULL AND length(trim(p_motivo)) > 0 THEN
        CASE
          WHEN "observacoes" IS NULL OR length(trim("observacoes")) = 0 THEN trim(p_motivo)
          ELSE "observacoes" || E'\n' || trim(p_motivo)
        END
      ELSE "observacoes"
    END,
    "atualizadoPor" = auth.uid()
  WHERE "id" = p_prePedidoId;
END;
$$;

-- =============================================================
-- 3. RLS + GRANTS
-- =============================================================
ALTER TABLE public."PrePedidoMarketplace"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PrePedidoMarketplaceItem" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "PrePedidoMarketplace_admin" ON public."PrePedidoMarketplace";
CREATE POLICY "PrePedidoMarketplace_admin" ON public."PrePedidoMarketplace"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

DROP POLICY IF EXISTS "PrePedidoMarketplaceItem_admin" ON public."PrePedidoMarketplaceItem";
CREATE POLICY "PrePedidoMarketplaceItem_admin" ON public."PrePedidoMarketplaceItem"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

GRANT SELECT, INSERT, UPDATE, DELETE ON public."PrePedidoMarketplace"     TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."PrePedidoMarketplaceItem" TO authenticated;

GRANT EXECUTE ON FUNCTION public."aceitarPrePedidoMarketplace"(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public."recusarPrePedidoMarketplace"(UUID, TEXT) TO authenticated;
