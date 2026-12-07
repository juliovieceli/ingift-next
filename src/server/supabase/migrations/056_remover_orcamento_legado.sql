-- 056: Remover legado Orcamento* (após 050 migrado e validado)
-- Mantém PedidoVenda.tipo = 'orcamento' | 'pedido_venda' | 'consignacao'.

-- ---------- 0. Coluna pedidoVendaId no log (se faltar) ----------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'FinanceiroLogOperacao' AND column_name = 'pedidoVendaId'
  ) THEN
    ALTER TABLE public."FinanceiroLogOperacao"
      ADD COLUMN "pedidoVendaId" UUID REFERENCES public."PedidoVenda"("id");
  END IF;
END $$;

-- ---------- 1. Backfill FKs residual (só se Orcamento ainda existir) ----------
DO $$
BEGIN
  IF to_regclass('public."Orcamento"') IS NULL THEN
    RAISE NOTICE 'Tabela Orcamento já removida — pulando backfill';
    RETURN;
  END IF;

  UPDATE public."ConsignacaoItem" ci
  SET
    "pedidoVendaId" = COALESCE(ci."pedidoVendaId", o."pedidoVendaId", pv."id"),
    "pedidoVendaItemId" = COALESCE(
      ci."pedidoVendaItemId",
      (
        SELECT pvi."id"
        FROM public."PedidoVendaItem" pvi
        WHERE pvi."orcamentoItemId" = ci."orcamentoItemId"
        LIMIT 1
      )
    )
  FROM public."Orcamento" o
  LEFT JOIN public."PedidoVenda" pv ON pv."orcamentoId" = o."id"
  WHERE ci."orcamentoId" = o."id"
    AND (ci."pedidoVendaId" IS NULL OR (ci."orcamentoItemId" IS NOT NULL AND ci."pedidoVendaItemId" IS NULL));

  UPDATE public."FinanceiroTitulo" t
  SET "pedidoVendaId" = COALESCE(t."pedidoVendaId", o."pedidoVendaId", pv."id")
  FROM public."Orcamento" o
  LEFT JOIN public."PedidoVenda" pv ON pv."orcamentoId" = o."id"
  WHERE t."orcamentoId" = o."id"
    AND t."pedidoVendaId" IS NULL;

  UPDATE public."EstoqueMovimentacao" m
  SET "pedidoVendaId" = COALESCE(m."pedidoVendaId", o."pedidoVendaId", pv."id")
  FROM public."Orcamento" o
  LEFT JOIN public."PedidoVenda" pv ON pv."orcamentoId" = o."id"
  WHERE m."orcamentoId" = o."id"
    AND m."pedidoVendaId" IS NULL;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'FinanceiroLogOperacao' AND column_name = 'orcamentoId'
  ) THEN
    UPDATE public."FinanceiroLogOperacao" l
    SET "pedidoVendaId" = COALESCE(l."pedidoVendaId", o."pedidoVendaId", pv."id")
    FROM public."Orcamento" o
    LEFT JOIN public."PedidoVenda" pv ON pv."orcamentoId" = o."id"
    WHERE l."orcamentoId" = o."id"
      AND l."pedidoVendaId" IS NULL;
  END IF;
END $$;

-- ---------- 2. Estoque revert por pedido ----------
CREATE OR REPLACE FUNCTION public."reverterEstoquePedidoVenda"(p_pedidoVendaId UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r RECORD;
  v_reserva UUID;
  v_liberacao UUID;
  v_saida UUID;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  v_reserva := public."obterTipoMovimentacao"('reserva_pedido');
  v_liberacao := public."obterTipoMovimentacao"('liberacao_reserva');
  v_saida := public."obterTipoMovimentacao"('saida_pedido');

  FOR r IN
    SELECT
      m."materialId" AS mid,
      COALESCE(SUM(CASE WHEN m."tipoMovimentacaoId" = v_reserva
        THEN COALESCE(m."quantidade", m."quantidadeG", 0) ELSE 0 END), 0) AS q_reserva,
      COALESCE(SUM(CASE WHEN m."tipoMovimentacaoId" = v_liberacao
        THEN COALESCE(m."quantidade", m."quantidadeG", 0) ELSE 0 END), 0) AS q_liberacao,
      COALESCE(SUM(CASE WHEN m."tipoMovimentacaoId" = v_saida
        THEN COALESCE(m."quantidade", m."quantidadeG", 0) ELSE 0 END), 0) AS q_saida
    FROM public."EstoqueMovimentacao" m
    WHERE m."pedidoVendaId" = p_pedidoVendaId
      AND m."materialId" IS NOT NULL
      AND m."tipoMovimentacaoId" IN (v_reserva, v_liberacao, v_saida)
    GROUP BY m."materialId"
  LOOP
    PERFORM 1 FROM public."Material" WHERE "id" = r.mid FOR UPDATE;
    UPDATE public."Material" SET
      "estoqueAtual" = "estoqueAtual" + r.q_saida,
      "estoqueReservado" = GREATEST(0, "estoqueReservado" - r.q_reserva + r.q_liberacao + r.q_saida)
    WHERE "id" = r.mid;
  END LOOP;

  DELETE FROM public."EstoqueMovimentacao"
  WHERE "pedidoVendaId" = p_pedidoVendaId
    AND "tipoMovimentacaoId" IN (v_reserva, v_liberacao, v_saida);
END;
$$;

GRANT EXECUTE ON FUNCTION public."reverterEstoquePedidoVenda"(UUID) TO authenticated;

-- ---------- 3. Reverter consignação a partir do pedido ----------
CREATE OR REPLACE FUNCTION public."reverterConsignacaoPedido"(
  "p_pedidoVendaId" UUID
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ped           RECORD;
  v_temFinanceiro BOOLEAN;
  v_statusAberto  UUID;
  v_statusAntigo UUID;
BEGIN
  IF NOT public."ehAdmin"() THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  SELECT * INTO v_ped FROM public."PedidoVenda" WHERE "id" = "p_pedidoVendaId" FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;
  IF v_ped."consignacaoId" IS NULL AND v_ped."tipo" IS DISTINCT FROM 'consignacao' THEN
    RAISE EXCEPTION 'Pedido não está consignado';
  END IF;

  SELECT (
    EXISTS (
      SELECT 1 FROM public."ConsignacaoRecebimento"
      WHERE "consignacaoId" = v_ped."consignacaoId"
    )
    OR EXISTS (
      SELECT 1 FROM public."FinanceiroTitulo"
      WHERE "consignacaoId" = v_ped."consignacaoId"
    )
  ) INTO v_temFinanceiro;

  IF v_temFinanceiro THEN
    RAISE EXCEPTION 'Consignação possui faturamentos/recebimentos — estorne o financeiro antes de reverter';
  END IF;

  DELETE FROM public."ConsignacaoItem" WHERE "pedidoVendaId" = "p_pedidoVendaId";
  PERFORM public."reverterEstoquePedidoVenda"("p_pedidoVendaId");

  SELECT "id" INTO v_statusAberto
  FROM public."PedidoVendaStatus"
  WHERE "codigo" = 'em_aberto' AND "ativo" = true
  LIMIT 1;
  IF v_statusAberto IS NULL THEN
    RAISE EXCEPTION 'Status em_aberto não encontrado';
  END IF;

  v_statusAntigo := v_ped."statusPedidoVendaId";

  UPDATE public."PedidoVenda"
  SET
    "tipo" = 'orcamento',
    "consignacaoId" = NULL,
    "travado" = false,
    "statusPedidoVendaId" = v_statusAberto,
    "atualizadoPor" = auth.uid()
  WHERE "id" = "p_pedidoVendaId";

  INSERT INTO public."PedidoVendaStatusHistorico"
    ("pedidoVendaId", "statusAnteriorId", "statusNovoId", "observacoes", "alteradoPor")
  VALUES
    ("p_pedidoVendaId", v_statusAntigo, v_statusAberto, 'Consignação revertida — voltou a orçamento', auth.uid());
END;
$$;

GRANT EXECUTE ON FUNCTION public."reverterConsignacaoPedido"(UUID) TO authenticated;

-- ---------- 4. DROP legado Orcamento* ----------
ALTER TABLE public."PedidoVenda" DROP CONSTRAINT IF EXISTS "fk_orcamento_pedido_venda";
ALTER TABLE public."PedidoVenda" DROP CONSTRAINT IF EXISTS "PedidoVenda_orcamentoId_fkey";
DROP INDEX IF EXISTS public."uq_pedido_venda_orcamento";
ALTER TABLE public."PedidoVenda" DROP COLUMN IF EXISTS "orcamentoId";

ALTER TABLE public."PedidoVendaItem" DROP CONSTRAINT IF EXISTS "PedidoVendaItem_orcamentoItemId_fkey";
ALTER TABLE public."PedidoVendaItem" DROP COLUMN IF EXISTS "orcamentoItemId";

ALTER TABLE public."ConsignacaoItem" DROP CONSTRAINT IF EXISTS "ConsignacaoItem_orcamentoId_fkey";
ALTER TABLE public."ConsignacaoItem" DROP CONSTRAINT IF EXISTS "ConsignacaoItem_orcamentoItemId_fkey";
ALTER TABLE public."ConsignacaoItem" DROP COLUMN IF EXISTS "orcamentoId";
ALTER TABLE public."ConsignacaoItem" DROP COLUMN IF EXISTS "orcamentoItemId";

ALTER TABLE public."FinanceiroTitulo" DROP CONSTRAINT IF EXISTS "FinanceiroTitulo_orcamentoId_fkey";
DROP INDEX IF EXISTS public."idxTituloOrcamento";
ALTER TABLE public."FinanceiroTitulo" DROP COLUMN IF EXISTS "orcamentoId";

ALTER TABLE public."FinanceiroLogOperacao" DROP CONSTRAINT IF EXISTS "FinanceiroLogOperacao_orcamentoId_fkey";
ALTER TABLE public."FinanceiroLogOperacao" DROP COLUMN IF EXISTS "orcamentoId";

ALTER TABLE public."EstoqueMovimentacao" DROP CONSTRAINT IF EXISTS "EstoqueMovimentacao_orcamentoId_fkey";
ALTER TABLE public."EstoqueMovimentacao" DROP COLUMN IF EXISTS "orcamentoId";

DROP TABLE IF EXISTS public."OrcamentoItemComposicao" CASCADE;
DROP TABLE IF EXISTS public."OrcamentoItem" CASCADE;
DROP TABLE IF EXISTS public."OrcamentoDadosCalculo" CASCADE;
DROP TABLE IF EXISTS public."OrcamentoHistoricoStatus" CASCADE;
DROP TABLE IF EXISTS public."Orcamento" CASCADE;
DROP TABLE IF EXISTS public."OrcamentoStatus" CASCADE;

DROP FUNCTION IF EXISTS public."consignarOrcamento"(UUID, UUID);
DROP FUNCTION IF EXISTS public."converterOrcamentoParaPedidoVenda"(UUID);
DROP FUNCTION IF EXISTS public."baixarMaterialOrcamento"(UUID);
DROP FUNCTION IF EXISTS public."reverterConsignacaoOrcamento"(UUID);
DROP FUNCTION IF EXISTS public."reverterEstoqueOrcamento"(UUID);
DROP FUNCTION IF EXISTS public."orcamentoTemMovimentacaoEstoque"(UUID);
DROP FUNCTION IF EXISTS public."faturarOrcamento"(UUID, UUID, DATE, TEXT, TEXT);
DROP FUNCTION IF EXISTS public."reservarMaterialOrcamento"(UUID);
DROP FUNCTION IF EXISTS public."liberarReservaMaterial"(UUID);
DROP FUNCTION IF EXISTS public."reservarFilamentoOrcamento"(UUID);
DROP FUNCTION IF EXISTS public."liberarReservaFilamento"(UUID);
DROP FUNCTION IF EXISTS public."baixarFilamentoOrcamento"(UUID);

NOTIFY pgrst, 'reload schema';
