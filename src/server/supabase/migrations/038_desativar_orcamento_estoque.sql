-- Desativa estoque/faturamento no orçamento: efeitos migram para PedidoVenda (034).

-- =============================================================
-- 1. Desabilitar trigger de efeitos de estoque no Orcamento
-- =============================================================
DROP TRIGGER IF EXISTS "trgEfeitosStatusOrcamento" ON public."Orcamento";

-- Função permanece no banco (histórico / leitura), mas não é mais disparada.
-- Opcionalmente no-op para evitar efeitos se recriada por engano:
CREATE OR REPLACE FUNCTION public."aplicarEfeitosStatusOrcamento"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Desativado: estoque operacional migrou para PedidoVenda (aplicarEfeitosStatusPedidoVenda).
  RETURN NEW;
END;
$$;

-- =============================================================
-- 2. Revogar faturarOrcamento (vendas via PedidoVenda)
-- =============================================================
REVOKE ALL ON FUNCTION public."faturarOrcamento"(UUID, UUID, DATE, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public."faturarOrcamento"(UUID, UUID, DATE, TEXT, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public."faturarOrcamento"(UUID, UUID, DATE, TEXT, TEXT) FROM authenticated;

-- Assinatura antiga (pré-032), se ainda existir
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'faturarOrcamento'
      AND pg_get_function_identity_arguments(p.oid) = 'uuid, uuid, date, text'
  ) THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public."faturarOrcamento"(UUID, UUID, DATE, TEXT) FROM PUBLIC';
    EXECUTE 'REVOKE ALL ON FUNCTION public."faturarOrcamento"(UUID, UUID, DATE, TEXT) FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public."faturarOrcamento"(UUID, UUID, DATE, TEXT) FROM authenticated';
  END IF;
END $$;

-- =============================================================
-- 3. Zerar flags de estoque em OrcamentoStatus
-- =============================================================
UPDATE public."OrcamentoStatus"
SET
  "reservaEstoque" = false,
  "baixaEstoque"   = false,
  "liberaReserva"  = false;
