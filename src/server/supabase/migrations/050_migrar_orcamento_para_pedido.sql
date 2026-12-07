-- =============================================================
-- 050: Migrar Orcamento → Pedido (tipo orcamento/venda/consignacao) + DROP
-- Rode no Supabase após 048 e 049. Valide contagens antes do DROP.
-- =============================================================

-- Relatório pré-migração (rode e anote):
-- SELECT 'Orcamento' AS t, COUNT(*) FROM public."Orcamento"
-- UNION ALL SELECT 'PedidoVenda', COUNT(*) FROM public."PedidoVenda";

DO $$
DECLARE
  v_orc RECORD;
  v_item RECORD;
  v_comp RECORD;
  v_statusEmAberto UUID;
  v_statusAguardando UUID;
  v_statusFinalizado UUID;
  v_pedidoId UUID;
  v_novoItemId UUID;
  v_tipoItem TEXT;
  v_qtd NUMERIC;
  v_custoSubtotal NUMERIC(12,2);
  v_precoSubtotal NUMERIC(12,2);
  v_valorFrete NUMERIC(12,2);
BEGIN
  SELECT "id" INTO v_statusEmAberto FROM public."PedidoVendaStatus" WHERE "codigo" = 'em_aberto' LIMIT 1;
  SELECT "id" INTO v_statusAguardando FROM public."PedidoVendaStatus" WHERE "codigo" = 'aguardando_pagamento' LIMIT 1;
  SELECT "id" INTO v_statusFinalizado FROM public."PedidoVendaStatus" WHERE "codigo" = 'finalizado' LIMIT 1;

  IF v_statusEmAberto IS NULL OR v_statusAguardando IS NULL OR v_statusFinalizado IS NULL THEN
    RAISE EXCEPTION 'Statuses em_aberto / aguardando_pagamento / finalizado necessários (rode 048)';
  END IF;

  FOR v_orc IN
    SELECT * FROM public."Orcamento" ORDER BY "criadoEm"
  LOOP
    -- Já tem pedido vinculado: só marcar tipo/origem e limpar depois
    IF v_orc."pedidoVendaId" IS NOT NULL THEN
      UPDATE public."PedidoVenda"
      SET
        "tipo" = CASE WHEN COALESCE(v_orc."consignado", false) THEN 'consignacao' ELSE 'pedido_venda' END,
        "origem" = CASE WHEN "origem" IN ('loja', 'marketplace') THEN "origem" ELSE 'interno' END,
        "consignacaoId" = COALESCE("consignacaoId", v_orc."consignacaoId")
      WHERE "id" = v_orc."pedidoVendaId";
      CONTINUE;
    END IF;

    -- Consignado sem pedido: criar pedido tipo consignacao finalizado
    IF COALESCE(v_orc."consignado", false) THEN
      INSERT INTO public."PedidoVenda" (
        "clienteId", "statusPedidoVendaId", "origem", "tipo", "orcamentoId",
        "consignacaoId", "configuracaoImpressoraId", "travado",
        "custoSubtotal", "precoSubtotal", "precoTotal", "observacoes", "criadoPor", "criadoEm"
      ) VALUES (
        v_orc."clienteId",
        v_statusFinalizado,
        'interno',
        'consignacao',
        v_orc."id",
        v_orc."consignacaoId",
        v_orc."configuracaoImpressoraId",
        true,
        COALESCE(v_orc."custoSubtotal", 0),
        COALESCE(v_orc."precoTotal", 0),
        COALESCE(v_orc."precoTotal", 0),
        v_orc."observacoes",
        v_orc."criadoPor",
        v_orc."criadoEm"
      )
      RETURNING "id" INTO v_pedidoId;
    ELSE
      -- Orçamento aberto / histórico sem pedido → tipo orcamento em_aberto
      -- (mesmo já "fechados" sem pedido ficam como orçamento cancelável/histórico)
      INSERT INTO public."PedidoVenda" (
        "clienteId", "statusPedidoVendaId", "origem", "tipo", "orcamentoId",
        "configuracaoImpressoraId", "travado",
        "custoSubtotal", "precoSubtotal", "precoTotal", "observacoes", "criadoPor", "criadoEm"
      ) VALUES (
        v_orc."clienteId",
        v_statusEmAberto,
        'interno',
        'orcamento',
        v_orc."id",
        v_orc."configuracaoImpressoraId",
        COALESCE(v_orc."travado", false),
        COALESCE(v_orc."custoSubtotal", 0),
        COALESCE(v_orc."precoTotal", 0),
        COALESCE(v_orc."precoTotal", 0),
        v_orc."observacoes",
        v_orc."criadoPor",
        v_orc."criadoEm"
      )
      RETURNING "id" INTO v_pedidoId;
    END IF;

    SELECT
      COALESCE(SUM(CASE WHEN COALESCE(oi."ehFrete", false) THEN 0 ELSE oi."custoProducaoTotal" END), 0),
      COALESCE(SUM(CASE WHEN COALESCE(oi."ehFrete", false) THEN 0 ELSE oi."precoFinal" END), 0),
      COALESCE(SUM(CASE WHEN COALESCE(oi."ehFrete", false) THEN oi."precoFinal" ELSE 0 END), 0)
    INTO v_custoSubtotal, v_precoSubtotal, v_valorFrete
    FROM public."OrcamentoItem" oi
    WHERE oi."orcamentoId" = v_orc."id";

    UPDATE public."PedidoVenda"
    SET
      "custoSubtotal" = v_custoSubtotal,
      "precoSubtotal" = v_precoSubtotal,
      "valorFrete" = v_valorFrete,
      "precoTotal" = COALESCE(v_orc."precoTotal", v_precoSubtotal + v_valorFrete)
    WHERE "id" = v_pedidoId;

    FOR v_item IN
      SELECT * FROM public."OrcamentoItem"
      WHERE "orcamentoId" = v_orc."id"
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
        "orcamentoItemId", "materialId", "ordem", "dadosCalculo"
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
        COALESCE(v_item."ordem", 0),
        jsonb_build_object(
          'nomePeca', v_item."nomePeca",
          'tempoHoras', v_item."tempoHoras",
          'tempoMinutos', v_item."tempoMinutos",
          'quantidade', v_item."quantidade",
          'observacoes', v_item."observacoes",
          'taxaFalha', v_item."taxaFalha",
          'margemMultiplicador', v_item."margemMultiplicador",
          'taxaMarketplace', v_item."taxaMarketplace",
          'adicional', v_item."adicional",
          'desconto', v_item."desconto",
          'consumoKwh', v_item."consumoKwh",
          'precoKwh', v_item."precoKwh",
          'valorMaquina', v_item."valorMaquina",
          'vidaUtilHoras', v_item."vidaUtilHoras"
        )
      )
      RETURNING "id" INTO v_novoItemId;

      FOR v_comp IN
        SELECT * FROM public."OrcamentoItemComposicao"
        WHERE "itemOrcamentoId" = v_item."id" AND "materialId" IS NOT NULL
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

      -- Religar consignacao itens órfãos
      UPDATE public."ConsignacaoItem"
      SET "pedidoVendaId" = v_pedidoId, "pedidoVendaItemId" = v_novoItemId
      WHERE "orcamentoItemId" = v_item."id" AND "pedidoVendaItemId" IS NULL;
    END LOOP;

    UPDATE public."Orcamento" SET "pedidoVendaId" = v_pedidoId WHERE "id" = v_orc."id";
  END LOOP;
END $$;

-- Religar consignações restantes por orcamentoId
UPDATE public."ConsignacaoItem" ci
SET "pedidoVendaId" = pv."id"
FROM public."PedidoVenda" pv
WHERE ci."orcamentoId" IS NOT NULL
  AND pv."orcamentoId" = ci."orcamentoId"
  AND ci."pedidoVendaId" IS NULL;

-- =============================================================
-- DROP Orçamento (descomente após validar migração)
-- =============================================================
/*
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

DROP TABLE IF EXISTS public."OrcamentoItemComposicao" CASCADE;
DROP TABLE IF EXISTS public."OrcamentoItem" CASCADE;
DROP TABLE IF EXISTS public."OrcamentoDadosCalculo" CASCADE;
DROP TABLE IF EXISTS public."OrcamentoHistoricoStatus" CASCADE;
DROP TABLE IF EXISTS public."Orcamento" CASCADE;
DROP TABLE IF EXISTS public."OrcamentoStatus" CASCADE;

DROP FUNCTION IF EXISTS public."consignarOrcamento"(UUID, UUID);
DROP FUNCTION IF EXISTS public."converterOrcamentoParaPedidoVenda"(UUID);
DROP FUNCTION IF EXISTS public."baixarMaterialOrcamento"(UUID);
*/

NOTIFY pgrst, 'reload schema';
