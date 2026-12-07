-- Pedido de Venda: status, itens, composição, pagamentos, histórico;
-- estoque atrelado ao pedido; RPCs de conversão/status/pagamento/carrinho.

-- =============================================================
-- 1. TIPOS DE MOVIMENTAÇÃO (pedido)
-- =============================================================
INSERT INTO public."EstoqueTipoMovimentacao" ("codigo", "nome") VALUES
  ('reserva_pedido', 'Reserva de pedido de venda'),
  ('saida_pedido',   'Saída por pedido de venda')
ON CONFLICT ("codigo") DO NOTHING;

-- =============================================================
-- 2. PedidoVendaStatus
-- =============================================================
CREATE TABLE IF NOT EXISTS public."PedidoVendaStatus" (
  "id"             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "codigo"         TEXT NOT NULL UNIQUE,
  "nome"           TEXT NOT NULL,
  "ordem"          INT NOT NULL DEFAULT 0,
  "cor"            TEXT,
  "ativo"          BOOLEAN NOT NULL DEFAULT true,
  "travaEdicao"    BOOLEAN NOT NULL DEFAULT false,
  "reservaEstoque" BOOLEAN NOT NULL DEFAULT false,
  "baixaEstoque"   BOOLEAN NOT NULL DEFAULT false,
  "liberaReserva"  BOOLEAN NOT NULL DEFAULT false
);

INSERT INTO public."PedidoVendaStatus"
  ("codigo", "nome", "ordem", "cor", "travaEdicao", "reservaEstoque", "baixaEstoque", "liberaReserva")
VALUES
  ('aguardando_pagamento', 'Aguardando pagamento', 1, '#F59E0B', false, false, false, false),
  ('pago',                 'Pago',                 2, '#22C55E', false, true,  false, false),
  ('em_producao',          'Em produção',          3, '#3B82F6', true,  false, false, false),
  ('em_separacao',         'Em separação',         4, '#8B5CF6', true,  false, true,  false),
  ('enviado',              'Enviado',              5, '#06B6D4', true,  false, false, false),
  ('entregue',             'Entregue',             6, '#10B981', true,  false, false, false),
  ('cancelado',            'Cancelado',            7, '#EF4444', true,  false, false, true)
ON CONFLICT ("codigo") DO NOTHING;

-- =============================================================
-- 3. PedidoVenda (+ itens, composição, pagamento, histórico)
-- =============================================================
CREATE TABLE IF NOT EXISTS public."PedidoVenda" (
  "id"                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "numeroSequencial"         SERIAL,
  "clienteId"                UUID NOT NULL REFERENCES public."Cliente"("id"),
  "statusPedidoVendaId"      UUID NOT NULL REFERENCES public."PedidoVendaStatus"("id"),
  "origem"                   TEXT NOT NULL DEFAULT 'orcamento'
                               CHECK ("origem" IN ('loja', 'marketplace', 'orcamento')),
  "orcamentoId"              UUID REFERENCES public."Orcamento"("id"),
  "prePedidoMarketplaceId"   UUID,
  "configuracaoImpressoraId" UUID REFERENCES public."ImpressoraConfiguracao"("id"),
  "travado"                  BOOLEAN NOT NULL DEFAULT false,
  "custoSubtotal"            NUMERIC(12,2) NOT NULL DEFAULT 0,
  "precoSubtotal"            NUMERIC(12,2) NOT NULL DEFAULT 0,
  "valorFrete"               NUMERIC(12,2) NOT NULL DEFAULT 0,
  "valorDesconto"            NUMERIC(12,2) NOT NULL DEFAULT 0,
  "precoTotal"               NUMERIC(12,2) NOT NULL DEFAULT 0,
  "enderecoEntrega"          JSONB NOT NULL DEFAULT '{}',
  "observacoes"              TEXT,
  "criadoEm"                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  "atualizadoEm"             TIMESTAMPTZ NOT NULL DEFAULT now(),
  "criadoPor"                UUID REFERENCES public."Perfil"("id"),
  "atualizadoPor"            UUID REFERENCES public."Perfil"("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_pedido_venda_orcamento"
  ON public."PedidoVenda"("orcamentoId")
  WHERE "orcamentoId" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idxPedidoVendaCliente" ON public."PedidoVenda"("clienteId");
CREATE INDEX IF NOT EXISTS "idxPedidoVendaStatus"  ON public."PedidoVenda"("statusPedidoVendaId");
CREATE INDEX IF NOT EXISTS "idxPedidoVendaOrigem"  ON public."PedidoVenda"("origem");

CREATE TABLE IF NOT EXISTS public."PedidoVendaItem" (
  "id"               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "pedidoVendaId"    UUID NOT NULL REFERENCES public."PedidoVenda"("id") ON DELETE CASCADE,
  "tipo"             TEXT NOT NULL DEFAULT 'peca'
                       CHECK ("tipo" IN ('peca', 'avulso', 'portfolio', 'frete')),
  "descricao"        TEXT NOT NULL,
  "quantidade"       NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK ("quantidade" > 0),
  "custoUnitario"    NUMERIC(12,4) NOT NULL DEFAULT 0,
  "precoUnitario"    NUMERIC(12,2) NOT NULL DEFAULT 0,
  "valorTotal"       NUMERIC(12,2) NOT NULL DEFAULT 0,
  "portfolioItemId"  UUID REFERENCES public."PortfolioItem"("id"),
  "orcamentoItemId"  UUID REFERENCES public."OrcamentoItem"("id"),
  "materialId"       UUID REFERENCES public."Material"("id"),
  "ordem"            INT NOT NULL DEFAULT 0,
  "criadoEm"         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idxPedidoVendaItemPedido"
  ON public."PedidoVendaItem"("pedidoVendaId");

CREATE TABLE IF NOT EXISTS public."PedidoVendaItemComposicao" (
  "id"                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "pedidoVendaItemId" UUID NOT NULL REFERENCES public."PedidoVendaItem"("id") ON DELETE CASCADE,
  "materialId"        UUID NOT NULL REFERENCES public."Material"("id"),
  "categoria"         TEXT NOT NULL DEFAULT 'insumo',
  "descricao"         TEXT,
  "tipo"              TEXT,
  "cor"               TEXT,
  "quantidade"        NUMERIC(12,4) NOT NULL DEFAULT 0,
  "unidadeMedida"     TEXT NOT NULL DEFAULT 'un',
  "custoUnitario"     NUMERIC(12,4) NOT NULL DEFAULT 0,
  "custoTotal"        NUMERIC(12,2) NOT NULL DEFAULT 0,
  "pesoG"             NUMERIC(10,2),
  "ordem"             INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS "idxPedidoVendaItemComposicaoItem"
  ON public."PedidoVendaItemComposicao"("pedidoVendaItemId");

CREATE TABLE IF NOT EXISTS public."PedidoVendaPagamento" (
  "id"                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "pedidoVendaId"     UUID NOT NULL REFERENCES public."PedidoVenda"("id") ON DELETE CASCADE,
  "provider"          TEXT NOT NULL CHECK ("provider" IN ('stripe', 'manual', 'marketplace')),
  "providerPaymentId" TEXT,
  "status"            TEXT NOT NULL DEFAULT 'pendente'
                        CHECK ("status" IN ('pendente', 'confirmado', 'falhou', 'estornado', 'cancelado')),
  "valor"             NUMERIC(12,2) NOT NULL CHECK ("valor" > 0),
  "metadata"          JSONB NOT NULL DEFAULT '{}',
  "observacoes"       TEXT,
  "financeiroTituloId" UUID REFERENCES public."FinanceiroTitulo"("id"),
  "criadoEm"          TIMESTAMPTZ NOT NULL DEFAULT now(),
  "criadoPor"         UUID REFERENCES public."Perfil"("id")
);

CREATE INDEX IF NOT EXISTS "idxPedidoVendaPagamentoPedido"
  ON public."PedidoVendaPagamento"("pedidoVendaId");

CREATE TABLE IF NOT EXISTS public."PedidoVendaStatusHistorico" (
  "id"               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "pedidoVendaId"    UUID NOT NULL REFERENCES public."PedidoVenda"("id") ON DELETE CASCADE,
  "statusAnteriorId" UUID REFERENCES public."PedidoVendaStatus"("id"),
  "statusNovoId"     UUID NOT NULL REFERENCES public."PedidoVendaStatus"("id"),
  "observacoes"      TEXT,
  "alteradoEm"       TIMESTAMPTZ NOT NULL DEFAULT now(),
  "alteradoPor"      UUID REFERENCES public."Perfil"("id")
);

CREATE INDEX IF NOT EXISTS "idxPedidoVendaStatusHistoricoPedido"
  ON public."PedidoVendaStatusHistorico"("pedidoVendaId");

-- =============================================================
-- 4. CarrinhoLoja (sessão anônima / cookie)
-- =============================================================
CREATE TABLE IF NOT EXISTS public."CarrinhoLoja" (
  "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "sessionId"   TEXT NOT NULL UNIQUE,
  "clienteId"   UUID REFERENCES public."Cliente"("id"),
  "itens"       JSONB NOT NULL DEFAULT '[]',
  "criadoEm"    TIMESTAMPTZ NOT NULL DEFAULT now(),
  "atualizadoEm" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idxCarrinhoLojaSession" ON public."CarrinhoLoja"("sessionId");

-- =============================================================
-- 5. Colunas em tabelas existentes
-- =============================================================
ALTER TABLE public."Orcamento"
  ADD COLUMN IF NOT EXISTS "pedidoVendaId" UUID;

ALTER TABLE public."Orcamento"
  DROP CONSTRAINT IF EXISTS "fk_orcamento_pedido_venda";
ALTER TABLE public."Orcamento"
  ADD CONSTRAINT "fk_orcamento_pedido_venda"
  FOREIGN KEY ("pedidoVendaId") REFERENCES public."PedidoVenda"("id");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_orcamento_pedido_venda"
  ON public."Orcamento"("pedidoVendaId")
  WHERE "pedidoVendaId" IS NOT NULL;

ALTER TABLE public."FinanceiroTitulo"
  ADD COLUMN IF NOT EXISTS "pedidoVendaId" UUID;

ALTER TABLE public."FinanceiroTitulo"
  DROP CONSTRAINT IF EXISTS "fk_titulo_pedido_venda";
ALTER TABLE public."FinanceiroTitulo"
  ADD CONSTRAINT "fk_titulo_pedido_venda"
  FOREIGN KEY ("pedidoVendaId") REFERENCES public."PedidoVenda"("id");

ALTER TABLE public."FinanceiroTitulo"
  DROP CONSTRAINT IF EXISTS "chk_tipo_pedido_venda";
ALTER TABLE public."FinanceiroTitulo"
  ADD CONSTRAINT "chk_tipo_pedido_venda"
  CHECK ("pedidoVendaId" IS NULL OR "tipo" = 'receita');

CREATE UNIQUE INDEX IF NOT EXISTS "uq_titulo_pedido_venda_receita"
  ON public."FinanceiroTitulo"("pedidoVendaId")
  WHERE "pedidoVendaId" IS NOT NULL AND "tipo" = 'receita';

CREATE INDEX IF NOT EXISTS "idxTituloPedidoVenda" ON public."FinanceiroTitulo"("pedidoVendaId");

ALTER TABLE public."EstoqueMovimentacao"
  ADD COLUMN IF NOT EXISTS "pedidoVendaId" UUID REFERENCES public."PedidoVenda"("id");

CREATE INDEX IF NOT EXISTS "idxEstoqueMovimentacaoPedidoVenda"
  ON public."EstoqueMovimentacao"("pedidoVendaId");

-- FK circular PrePedidoMarketplace: criada em 035; placeholder column already on PedidoVenda
-- (prePedidoMarketplaceId FK added in 035)

DROP TRIGGER IF EXISTS "trgPedidoVendaAtualizado" ON public."PedidoVenda";
CREATE TRIGGER "trgPedidoVendaAtualizado" BEFORE UPDATE ON public."PedidoVenda"
  FOR EACH ROW EXECUTE FUNCTION public."atualizarTimestamp"();

DROP TRIGGER IF EXISTS "trgCarrinhoLojaAtualizado" ON public."CarrinhoLoja";
CREATE TRIGGER "trgCarrinhoLojaAtualizado" BEFORE UPDATE ON public."CarrinhoLoja"
  FOR EACH ROW EXECUTE FUNCTION public."atualizarTimestamp"();

-- =============================================================
-- 6. Histórico de status do pedido
-- =============================================================
CREATE OR REPLACE FUNCTION public."registrarHistoricoStatusPedidoVenda"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_obs TEXT;
BEGIN
  v_obs := NULLIF(trim(current_setting('app.pedido_status_obs', true)), '');
  IF TG_OP = 'UPDATE' AND OLD."statusPedidoVendaId" IS DISTINCT FROM NEW."statusPedidoVendaId" THEN
    INSERT INTO public."PedidoVendaStatusHistorico"
      ("pedidoVendaId", "statusAnteriorId", "statusNovoId", "observacoes", "alteradoPor")
    VALUES (NEW."id", OLD."statusPedidoVendaId", NEW."statusPedidoVendaId", v_obs, auth.uid());
  ELSIF TG_OP = 'INSERT' THEN
    INSERT INTO public."PedidoVendaStatusHistorico"
      ("pedidoVendaId", "statusAnteriorId", "statusNovoId", "observacoes", "alteradoPor")
    VALUES (NEW."id", NULL, NEW."statusPedidoVendaId", v_obs, auth.uid());
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trgHistoricoStatusPedidoVenda" ON public."PedidoVenda";
CREATE TRIGGER "trgHistoricoStatusPedidoVenda"
  AFTER INSERT OR UPDATE OF "statusPedidoVendaId" ON public."PedidoVenda"
  FOR EACH ROW EXECUTE FUNCTION public."registrarHistoricoStatusPedidoVenda"();

CREATE OR REPLACE FUNCTION public."impedirAlteracaoHistoricoPedidoVenda"()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Histórico de status do pedido é imutável';
END;
$$;

DROP TRIGGER IF EXISTS "trgHistoricoPedidoImutavelUpdate" ON public."PedidoVendaStatusHistorico";
CREATE TRIGGER "trgHistoricoPedidoImutavelUpdate"
  BEFORE UPDATE ON public."PedidoVendaStatusHistorico"
  FOR EACH ROW EXECUTE FUNCTION public."impedirAlteracaoHistoricoPedidoVenda"();

DROP TRIGGER IF EXISTS "trgHistoricoPedidoImutavelDelete" ON public."PedidoVendaStatusHistorico";
CREATE TRIGGER "trgHistoricoPedidoImutavelDelete"
  BEFORE DELETE ON public."PedidoVendaStatusHistorico"
  FOR EACH ROW EXECUTE FUNCTION public."impedirAlteracaoHistoricoPedidoVenda"();

-- =============================================================
-- 7. Estoque: processarMovimentacaoEstoque (inclui tipos de pedido)
-- =============================================================
CREATE OR REPLACE FUNCTION public."processarMovimentacaoEstoque"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_codigo TEXT;
  v_qtd NUMERIC;
BEGIN
  SELECT tm."codigo" INTO v_codigo
  FROM public."EstoqueTipoMovimentacao" tm WHERE tm."id" = NEW."tipoMovimentacaoId";

  IF NEW."materialId" IS NULL THEN
    RETURN NEW;
  END IF;

  v_qtd := COALESCE(NEW."quantidade", NEW."quantidadeG");
  IF v_qtd IS NULL OR v_qtd <= 0 THEN
    RETURN NEW;
  END IF;

  PERFORM 1 FROM public."Material" WHERE "id" = NEW."materialId" FOR UPDATE;

  IF v_codigo IN ('entrada_compra', 'entrada_manual') THEN
    IF NEW."valorTotal" IS NOT NULL AND NEW."valorTotal" >= 0 THEN
      UPDATE public."Material" SET
        "estoqueAtual" = "estoqueAtual" + v_qtd,
        "custoMedioUnitario" = CASE
          WHEN "estoqueAtual" = 0 THEN NEW."valorTotal" / NULLIF(v_qtd, 0)
          ELSE (("custoMedioUnitario" * "estoqueAtual") + NEW."valorTotal") / ("estoqueAtual" + v_qtd)
        END
      WHERE "id" = NEW."materialId";
    ELSE
      UPDATE public."Material" SET "estoqueAtual" = "estoqueAtual" + v_qtd
      WHERE "id" = NEW."materialId";
    END IF;
  ELSIF v_codigo IN ('perda', 'ajuste_manual') THEN
    UPDATE public."Material" SET "estoqueAtual" = GREATEST(0, "estoqueAtual" - v_qtd)
    WHERE "id" = NEW."materialId";
  ELSIF v_codigo IN ('saida_orcamento', 'saida_pedido') THEN
    UPDATE public."Material" SET
      "estoqueAtual" = GREATEST(0, "estoqueAtual" - v_qtd),
      "estoqueReservado" = GREATEST(0, "estoqueReservado" - v_qtd)
    WHERE "id" = NEW."materialId";
  ELSIF v_codigo IN ('reserva_orcamento', 'reserva_pedido') THEN
    UPDATE public."Material" SET "estoqueReservado" = "estoqueReservado" + v_qtd
    WHERE "id" = NEW."materialId";
  ELSIF v_codigo = 'liberacao_reserva' THEN
    UPDATE public."Material" SET "estoqueReservado" = GREATEST(0, "estoqueReservado" - v_qtd)
    WHERE "id" = NEW."materialId";
  END IF;

  RETURN NEW;
END;
$$;

-- Quantidade necessária por material no pedido
CREATE OR REPLACE FUNCTION public."materiaisNecessariosPedidoVenda"(p_pedidoVendaId UUID)
RETURNS TABLE("materialId" UUID, "quantidade" NUMERIC) LANGUAGE sql STABLE AS $$
  SELECT mid, SUM(total_q) AS quantidade
  FROM (
    SELECT c."materialId" AS mid, SUM(c."quantidade" * i."quantidade") AS total_q
    FROM public."PedidoVendaItemComposicao" c
    JOIN public."PedidoVendaItem" i ON i."id" = c."pedidoVendaItemId"
    WHERE i."pedidoVendaId" = p_pedidoVendaId
    GROUP BY c."materialId"
    UNION ALL
    SELECT i."materialId" AS mid, SUM(i."quantidade") AS total_q
    FROM public."PedidoVendaItem" i
    WHERE i."pedidoVendaId" = p_pedidoVendaId
      AND i."tipo" = 'avulso'
      AND i."materialId" IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public."PedidoVendaItemComposicao" c
        WHERE c."pedidoVendaItemId" = i."id"
      )
    GROUP BY i."materialId"
  ) x
  WHERE mid IS NOT NULL
  GROUP BY mid;
$$;

CREATE OR REPLACE FUNCTION public."saldoReservaPedidoVendaMaterial"(
  p_pedidoVendaId UUID,
  p_materialId UUID
)
RETURNS NUMERIC LANGUAGE sql STABLE AS $$
  SELECT COALESCE(SUM(
    CASE t."codigo"
      WHEN 'reserva_pedido' THEN COALESCE(m."quantidade", m."quantidadeG", 0)
      WHEN 'liberacao_reserva' THEN -COALESCE(m."quantidade", m."quantidadeG", 0)
      WHEN 'saida_pedido' THEN -COALESCE(m."quantidade", m."quantidadeG", 0)
      ELSE 0
    END
  ), 0)
  FROM public."EstoqueMovimentacao" m
  JOIN public."EstoqueTipoMovimentacao" t ON t."id" = m."tipoMovimentacaoId"
  WHERE m."pedidoVendaId" = p_pedidoVendaId
    AND m."materialId" = p_materialId;
$$;

CREATE OR REPLACE FUNCTION public."reservarMaterialPedidoVenda"(p_pedidoVendaId UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r RECORD;
  v_disponivel NUMERIC;
  v_tipo UUID;
  v_saldo NUMERIC;
  v_delta NUMERIC;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  v_tipo := public."obterTipoMovimentacao"('reserva_pedido');

  FOR r IN SELECT * FROM public."materiaisNecessariosPedidoVenda"(p_pedidoVendaId)
  LOOP
    v_saldo := public."saldoReservaPedidoVendaMaterial"(p_pedidoVendaId, r."materialId");
    v_delta := r.quantidade - v_saldo;
    IF v_delta <= 0 THEN
      CONTINUE;
    END IF;

    SELECT ("estoqueAtual" - "estoqueReservado") INTO v_disponivel
    FROM public."Material" WHERE "id" = r."materialId" FOR UPDATE;

    IF v_disponivel < v_delta THEN
      RAISE EXCEPTION 'Estoque disponível insuficiente para reserva do pedido';
    END IF;

    INSERT INTO public."EstoqueMovimentacao"
      ("materialId", "tipoMovimentacaoId", "quantidade", "quantidadeG", "pedidoVendaId", "criadoPor")
    VALUES (r."materialId", v_tipo, v_delta, v_delta, p_pedidoVendaId, auth.uid());
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public."liberarReservaMaterialPedidoVenda"(p_pedidoVendaId UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r RECORD;
  v_tipo UUID;
  v_saldo NUMERIC;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  v_tipo := public."obterTipoMovimentacao"('liberacao_reserva');

  FOR r IN SELECT * FROM public."materiaisNecessariosPedidoVenda"(p_pedidoVendaId)
  LOOP
    v_saldo := public."saldoReservaPedidoVendaMaterial"(p_pedidoVendaId, r."materialId");
    IF v_saldo <= 0 THEN
      CONTINUE;
    END IF;

    INSERT INTO public."EstoqueMovimentacao"
      ("materialId", "tipoMovimentacaoId", "quantidade", "quantidadeG", "pedidoVendaId", "criadoPor")
    VALUES (r."materialId", v_tipo, v_saldo, v_saldo, p_pedidoVendaId, auth.uid());
  END LOOP;

  FOR r IN
    SELECT DISTINCT m."materialId" AS mid
    FROM public."EstoqueMovimentacao" m
    JOIN public."EstoqueTipoMovimentacao" t ON t."id" = m."tipoMovimentacaoId"
    WHERE m."pedidoVendaId" = p_pedidoVendaId
      AND m."materialId" IS NOT NULL
      AND t."codigo" = 'reserva_pedido'
      AND NOT EXISTS (
        SELECT 1 FROM public."materiaisNecessariosPedidoVenda"(p_pedidoVendaId) n
        WHERE n."materialId" = m."materialId"
      )
  LOOP
    v_saldo := public."saldoReservaPedidoVendaMaterial"(p_pedidoVendaId, r.mid);
    IF v_saldo > 0 THEN
      INSERT INTO public."EstoqueMovimentacao"
        ("materialId", "tipoMovimentacaoId", "quantidade", "quantidadeG", "pedidoVendaId", "criadoPor")
      VALUES (r.mid, v_tipo, v_saldo, v_saldo, p_pedidoVendaId, auth.uid());
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public."baixarMaterialPedidoVenda"(p_pedidoVendaId UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r RECORD;
  v_tipo UUID;
  v_saldo NUMERIC;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  v_tipo := public."obterTipoMovimentacao"('saida_pedido');

  FOR r IN
    SELECT DISTINCT m."materialId" AS mid
    FROM public."EstoqueMovimentacao" m
    JOIN public."EstoqueTipoMovimentacao" t ON t."id" = m."tipoMovimentacaoId"
    WHERE m."pedidoVendaId" = p_pedidoVendaId
      AND m."materialId" IS NOT NULL
      AND t."codigo" IN ('reserva_pedido', 'liberacao_reserva', 'saida_pedido')
  LOOP
    v_saldo := public."saldoReservaPedidoVendaMaterial"(p_pedidoVendaId, r.mid);
    IF v_saldo <= 0 THEN
      CONTINUE;
    END IF;

    INSERT INTO public."EstoqueMovimentacao"
      ("materialId", "tipoMovimentacaoId", "quantidade", "quantidadeG", "pedidoVendaId", "criadoPor")
    VALUES (r.mid, v_tipo, v_saldo, v_saldo, p_pedidoVendaId, auth.uid());
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public."aplicarEfeitosStatusPedidoVenda"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_novo RECORD;
  v_antigo RECORD;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD."statusPedidoVendaId" IS DISTINCT FROM NEW."statusPedidoVendaId" THEN
    SELECT * INTO v_novo FROM public."PedidoVendaStatus" WHERE "id" = NEW."statusPedidoVendaId";
    SELECT * INTO v_antigo FROM public."PedidoVendaStatus" WHERE "id" = OLD."statusPedidoVendaId";

    IF v_novo."reservaEstoque" THEN
      PERFORM public."reservarMaterialPedidoVenda"(NEW."id");
    END IF;
    IF v_novo."baixaEstoque" THEN
      PERFORM public."baixarMaterialPedidoVenda"(NEW."id");
    END IF;
    IF v_novo."liberaReserva" THEN
      PERFORM public."liberarReservaMaterialPedidoVenda"(NEW."id");
    END IF;

    IF v_novo."travaEdicao" THEN
      NEW."travado" := true;
    END IF;
    IF v_antigo."travaEdicao" AND NOT v_novo."travaEdicao" THEN
      NEW."travado" := false;
    END IF;

    IF v_novo."codigo" = 'aguardando_pagamento' AND v_antigo."reservaEstoque" THEN
      PERFORM public."liberarReservaMaterialPedidoVenda"(NEW."id");
      NEW."travado" := false;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trgEfeitosStatusPedidoVenda" ON public."PedidoVenda";
CREATE TRIGGER "trgEfeitosStatusPedidoVenda"
  BEFORE UPDATE OF "statusPedidoVendaId" ON public."PedidoVenda"
  FOR EACH ROW EXECUTE FUNCTION public."aplicarEfeitosStatusPedidoVenda"();

-- =============================================================
-- 8. RPCs
-- =============================================================

-- Converter orçamento → pedido de venda (copia itens + composição)
CREATE OR REPLACE FUNCTION public."converterOrcamentoParaPedidoVenda"(
  p_orcamentoId UUID
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_orc            RECORD;
  v_statusId       UUID;
  v_pedidoId       UUID;
  v_item           RECORD;
  v_comp           RECORD;
  v_novoItemId     UUID;
  v_custoSubtotal  NUMERIC(12,2) := 0;
  v_precoSubtotal  NUMERIC(12,2) := 0;
  v_valorFrete     NUMERIC(12,2) := 0;
  v_tipoItem       TEXT;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT * INTO v_orc FROM public."Orcamento" WHERE "id" = p_orcamentoId FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado'; END IF;
  IF v_orc."pedidoVendaId" IS NOT NULL THEN
    RAISE EXCEPTION 'Orçamento já convertido em pedido de venda';
  END IF;
  IF COALESCE(v_orc."consignado", false) THEN
    RAISE EXCEPTION 'Orçamento consignado — não pode ser convertido em pedido';
  END IF;

  SELECT "id" INTO v_statusId
  FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'aguardando_pagamento' AND "ativo" = true
  LIMIT 1;
  IF v_statusId IS NULL THEN
    RAISE EXCEPTION 'Status aguardando_pagamento não encontrado';
  END IF;

  SELECT
    COALESCE(SUM(CASE WHEN COALESCE(oi."ehFrete", false) THEN 0 ELSE oi."custoProducaoTotal" END), 0),
    COALESCE(SUM(CASE WHEN COALESCE(oi."ehFrete", false) THEN 0 ELSE oi."precoFinal" END), 0),
    COALESCE(SUM(CASE WHEN COALESCE(oi."ehFrete", false) THEN oi."precoFinal" ELSE 0 END), 0)
  INTO v_custoSubtotal, v_precoSubtotal, v_valorFrete
  FROM public."OrcamentoItem" oi
  WHERE oi."orcamentoId" = p_orcamentoId;

  INSERT INTO public."PedidoVenda" (
    "clienteId", "statusPedidoVendaId", "origem", "orcamentoId",
    "configuracaoImpressoraId", "custoSubtotal", "precoSubtotal",
    "valorFrete", "valorDesconto", "precoTotal", "observacoes", "criadoPor"
  ) VALUES (
    v_orc."clienteId",
    v_statusId,
    'orcamento',
    p_orcamentoId,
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
    WHERE "orcamentoId" = p_orcamentoId
    ORDER BY "ordem", "criadoEm"
  LOOP
    IF COALESCE(v_item."ehFrete", false) THEN
      v_tipoItem := 'frete';
    ELSIF v_item."tipoItem" = 'avulso' THEN
      v_tipoItem := 'avulso';
    ELSE
      v_tipoItem := 'peca';
    END IF;

    INSERT INTO public."PedidoVendaItem" (
      "pedidoVendaId", "tipo", "descricao", "quantidade",
      "custoUnitario", "precoUnitario", "valorTotal",
      "orcamentoItemId", "materialId", "ordem"
    ) VALUES (
      v_pedidoId,
      v_tipoItem,
      v_item."nomePeca",
      v_item."quantidade",
      CASE WHEN COALESCE(v_item."quantidade", 0) > 0
        THEN v_item."custoProducaoTotal" / v_item."quantidade"
        ELSE v_item."custoProducaoTotal" END,
      CASE WHEN COALESCE(v_item."quantidade", 0) > 0
        THEN v_item."precoFinal" / v_item."quantidade"
        ELSE v_item."precoFinal" END,
      v_item."precoFinal",
      v_item."id",
      v_item."materialId",
      COALESCE(v_item."ordem", 0)
    )
    RETURNING "id" INTO v_novoItemId;

    FOR v_comp IN
      SELECT * FROM public."OrcamentoItemComposicao"
      WHERE "itemOrcamentoId" = v_item."id"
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
  SET "pedidoVendaId" = v_pedidoId, "travado" = true
  WHERE "id" = p_orcamentoId;

  RETURN v_pedidoId;
END;
$$;

CREATE OR REPLACE FUNCTION public."atualizarStatusPedidoVenda"(
  p_pedidoVendaId UUID,
  p_statusId      UUID,
  p_observacoes   TEXT DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido   RECORD;
  v_status   RECORD;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT * INTO v_pedido FROM public."PedidoVenda" WHERE "id" = p_pedidoVendaId FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido de venda não encontrado'; END IF;

  SELECT * INTO v_status FROM public."PedidoVendaStatus" WHERE "id" = p_statusId AND "ativo" = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Status inválido ou inativo'; END IF;

  IF v_pedido."statusPedidoVendaId" IS NOT DISTINCT FROM p_statusId THEN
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

-- Pagamento manual (admin): registra pagamento + título financeiro + status pago
CREATE OR REPLACE FUNCTION public."registrarPagamentoManualPedido"(
  p_pedidoVendaId UUID,
  p_valor         NUMERIC,
  p_planoContaId  UUID,
  p_contaCaixaId  UUID DEFAULT NULL,
  p_observacoes   TEXT DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido      RECORD;
  v_statusPago  UUID;
  v_pagId       UUID;
  v_tituloId    UUID;
  v_clienteNome TEXT;
  v_obs         TEXT;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  IF p_valor IS NULL OR p_valor <= 0 THEN
    RAISE EXCEPTION 'Valor do pagamento deve ser positivo';
  END IF;

  SELECT * INTO v_pedido FROM public."PedidoVenda" WHERE "id" = p_pedidoVendaId FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido de venda não encontrado'; END IF;

  SELECT c."nome" INTO v_clienteNome
  FROM public."Cliente" c WHERE c."id" = v_pedido."clienteId";

  v_obs := CASE
    WHEN v_clienteNome IS NOT NULL AND length(trim(v_clienteNome)) > 0
      THEN trim(v_clienteNome) || ' · Pedido #' || v_pedido."numeroSequencial"
    ELSE 'Pedido #' || v_pedido."numeroSequencial"
  END;

  INSERT INTO public."FinanceiroTitulo" (
    "tipo", "planoContaId", "valor", "dataVencimento", "descricao",
    "clienteId", "pedidoVendaId", "observacoes", "criadoPor"
  ) VALUES (
    'receita',
    p_planoContaId,
    p_valor,
    CURRENT_DATE,
    COALESCE(p_observacoes, 'Pedido #' || v_pedido."numeroSequencial"),
    v_pedido."clienteId",
    p_pedidoVendaId,
    v_obs,
    auth.uid()
  )
  RETURNING "id" INTO v_tituloId;

  IF p_contaCaixaId IS NOT NULL THEN
    PERFORM public."registrarBaixaTitulo"(v_tituloId, p_contaCaixaId, p_valor, CURRENT_DATE, p_observacoes);
  END IF;

  INSERT INTO public."PedidoVendaPagamento" (
    "pedidoVendaId", "provider", "status", "valor", "observacoes",
    "financeiroTituloId", "criadoPor", "metadata"
  ) VALUES (
    p_pedidoVendaId,
    'manual',
    'confirmado',
    p_valor,
    p_observacoes,
    v_tituloId,
    auth.uid(),
    jsonb_build_object('contaCaixaId', p_contaCaixaId)
  )
  RETURNING "id" INTO v_pagId;

  SELECT "id" INTO v_statusPago
  FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'pago' AND "ativo" = true
  LIMIT 1;

  IF v_statusPago IS NOT NULL THEN
    UPDATE public."PedidoVenda"
    SET "statusPedidoVendaId" = v_statusPago, "atualizadoPor" = auth.uid()
    WHERE "id" = p_pedidoVendaId
      AND "statusPedidoVendaId" IS DISTINCT FROM v_statusPago
      AND EXISTS (
        SELECT 1 FROM public."PedidoVendaStatus" s
        WHERE s."id" = "PedidoVenda"."statusPedidoVendaId"
          AND s."codigo" = 'aguardando_pagamento'
      );
  END IF;

  RETURN v_pagId;
END;
$$;

-- Carrinho: obter (cria vazio se não existir)
CREATE OR REPLACE FUNCTION public."obterCarrinho"(
  p_sessionId TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_carrinho RECORD;
BEGIN
  IF p_sessionId IS NULL OR length(trim(p_sessionId)) = 0 THEN
    RAISE EXCEPTION 'sessionId obrigatório';
  END IF;

  SELECT * INTO v_carrinho
  FROM public."CarrinhoLoja"
  WHERE "sessionId" = p_sessionId;

  IF NOT FOUND THEN
    INSERT INTO public."CarrinhoLoja" ("sessionId", "itens")
    VALUES (p_sessionId, '[]'::jsonb)
    RETURNING * INTO v_carrinho;
  END IF;

  RETURN jsonb_build_object(
    'id', v_carrinho."id",
    'sessionId', v_carrinho."sessionId",
    'clienteId', v_carrinho."clienteId",
    'itens', v_carrinho."itens",
    'atualizadoEm', v_carrinho."atualizadoEm"
  );
END;
$$;

-- Carrinho: substitui itens (array [{portfolioItemId, quantidade}])
CREATE OR REPLACE FUNCTION public."atualizarCarrinho"(
  p_sessionId TEXT,
  p_itens     JSONB,
  p_clienteId UUID DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_carrinho RECORD;
  v_item     JSONB;
  v_pid      UUID;
  v_qtd      NUMERIC;
BEGIN
  IF p_sessionId IS NULL OR length(trim(p_sessionId)) = 0 THEN
    RAISE EXCEPTION 'sessionId obrigatório';
  END IF;

  IF p_itens IS NULL OR jsonb_typeof(p_itens) <> 'array' THEN
    RAISE EXCEPTION 'itens deve ser um array JSON';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens)
  LOOP
    BEGIN
      v_pid := (v_item->>'portfolioItemId')::UUID;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'portfolioItemId inválido no carrinho';
    END;
    v_qtd := COALESCE((v_item->>'quantidade')::NUMERIC, 0);
    IF v_qtd <= 0 THEN
      RAISE EXCEPTION 'quantidade deve ser positiva';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public."PortfolioItem" WHERE "id" = v_pid) THEN
      RAISE EXCEPTION 'Item de portfólio não encontrado';
    END IF;
  END LOOP;

  INSERT INTO public."CarrinhoLoja" ("sessionId", "itens", "clienteId")
  VALUES (p_sessionId, p_itens, p_clienteId)
  ON CONFLICT ("sessionId") DO UPDATE
  SET
    "itens" = EXCLUDED."itens",
    "clienteId" = COALESCE(EXCLUDED."clienteId", public."CarrinhoLoja"."clienteId"),
    "atualizadoEm" = now()
  RETURNING * INTO v_carrinho;

  RETURN jsonb_build_object(
    'id', v_carrinho."id",
    'sessionId', v_carrinho."sessionId",
    'clienteId', v_carrinho."clienteId",
    'itens', v_carrinho."itens",
    'atualizadoEm', v_carrinho."atualizadoEm"
  );
END;
$$;

-- =============================================================
-- 9. RLS + GRANTS
-- =============================================================
ALTER TABLE public."PedidoVendaStatus"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PedidoVenda"                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PedidoVendaItem"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PedidoVendaItemComposicao"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PedidoVendaPagamento"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PedidoVendaStatusHistorico"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."CarrinhoLoja"                ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "PedidoVendaStatus_admin" ON public."PedidoVendaStatus";
CREATE POLICY "PedidoVendaStatus_admin" ON public."PedidoVendaStatus"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

DROP POLICY IF EXISTS "PedidoVendaStatus_select" ON public."PedidoVendaStatus";
CREATE POLICY "PedidoVendaStatus_select" ON public."PedidoVendaStatus"
  FOR SELECT USING ("ativo" = true);

DROP POLICY IF EXISTS "PedidoVenda_admin" ON public."PedidoVenda";
CREATE POLICY "PedidoVenda_admin" ON public."PedidoVenda"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

DROP POLICY IF EXISTS "PedidoVendaItem_admin" ON public."PedidoVendaItem";
CREATE POLICY "PedidoVendaItem_admin" ON public."PedidoVendaItem"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

DROP POLICY IF EXISTS "PedidoVendaItemComposicao_admin" ON public."PedidoVendaItemComposicao";
CREATE POLICY "PedidoVendaItemComposicao_admin" ON public."PedidoVendaItemComposicao"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

DROP POLICY IF EXISTS "PedidoVendaPagamento_admin" ON public."PedidoVendaPagamento";
CREATE POLICY "PedidoVendaPagamento_admin" ON public."PedidoVendaPagamento"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

DROP POLICY IF EXISTS "PedidoVendaStatusHistorico_admin" ON public."PedidoVendaStatusHistorico";
CREATE POLICY "PedidoVendaStatusHistorico_admin" ON public."PedidoVendaStatusHistorico"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

DROP POLICY IF EXISTS "CarrinhoLoja_admin" ON public."CarrinhoLoja";
CREATE POLICY "CarrinhoLoja_admin" ON public."CarrinhoLoja"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

GRANT SELECT, INSERT, UPDATE, DELETE ON public."PedidoVendaStatus"          TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."PedidoVenda"                TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."PedidoVendaItem"            TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."PedidoVendaItemComposicao"  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."PedidoVendaPagamento"       TO authenticated;
GRANT SELECT ON public."PedidoVendaStatusHistorico" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."CarrinhoLoja" TO authenticated;

GRANT USAGE, SELECT ON SEQUENCE public."PedidoVenda_numeroSequencial_seq" TO authenticated;

GRANT EXECUTE ON FUNCTION public."materiaisNecessariosPedidoVenda"(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public."saldoReservaPedidoVendaMaterial"(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public."reservarMaterialPedidoVenda"(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public."liberarReservaMaterialPedidoVenda"(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public."baixarMaterialPedidoVenda"(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public."converterOrcamentoParaPedidoVenda"(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public."atualizarStatusPedidoVenda"(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public."registrarPagamentoManualPedido"(UUID, NUMERIC, UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public."obterCarrinho"(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public."atualizarCarrinho"(TEXT, JSONB, UUID) TO authenticated;
