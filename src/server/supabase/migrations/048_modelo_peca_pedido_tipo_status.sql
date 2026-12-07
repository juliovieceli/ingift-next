-- =============================================================
-- 048: ModeloPeca + Pedido.tipo + status completos + matriz
-- =============================================================

-- ---------- 1. ItemOrcamentoModelo → ModeloPeca ----------
ALTER TABLE IF EXISTS public."ItemOrcamentoModelo" RENAME TO "ModeloPeca";
ALTER TABLE IF EXISTS public."ItemOrcamentoModeloComposicao" RENAME TO "ModeloPecaComposicao";

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'ModeloPecaComposicao' AND column_name = 'modeloItemId'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'ModeloPecaComposicao' AND column_name = 'modeloId'
  ) THEN
    ALTER TABLE public."ModeloPecaComposicao" RENAME COLUMN "modeloItemId" TO "modeloId";
  END IF;
END $$;

ALTER TABLE public."ModeloPeca"
  ADD COLUMN IF NOT EXISTS "favorito" BOOLEAN NOT NULL DEFAULT false;

DROP INDEX IF EXISTS public."idxItemOrcamentoModeloAtivo";
CREATE INDEX IF NOT EXISTS "idxModeloPecaAtivo"
  ON public."ModeloPeca"("ativo") WHERE "ativo" = true;
CREATE INDEX IF NOT EXISTS "idxModeloPecaFavorito"
  ON public."ModeloPeca"("favorito") WHERE "favorito" = true AND "ativo" = true;

DROP INDEX IF EXISTS public."idxItemOrcamentoModeloComposicaoModelo";
CREATE INDEX IF NOT EXISTS "idxModeloPecaComposicaoModelo"
  ON public."ModeloPecaComposicao"("modeloId");

DROP TRIGGER IF EXISTS "trgItemOrcamentoModeloAtualizado" ON public."ModeloPeca";
DROP TRIGGER IF EXISTS "trgModeloPecaAtualizado" ON public."ModeloPeca";
CREATE TRIGGER "trgModeloPecaAtualizado" BEFORE UPDATE ON public."ModeloPeca"
  FOR EACH ROW EXECUTE FUNCTION public."atualizarTimestamp"();

DROP POLICY IF EXISTS "admin_ItemOrcamentoModelo" ON public."ModeloPeca";
DROP POLICY IF EXISTS "admin_ModeloPeca" ON public."ModeloPeca";
CREATE POLICY "admin_ModeloPeca" ON public."ModeloPeca"
  FOR ALL TO authenticated
  USING (public."ehAdmin"())
  WITH CHECK (public."ehAdmin"());

DROP POLICY IF EXISTS "admin_ItemOrcamentoModeloComposicao" ON public."ModeloPecaComposicao";
DROP POLICY IF EXISTS "admin_ModeloPecaComposicao" ON public."ModeloPecaComposicao";
CREATE POLICY "admin_ModeloPecaComposicao" ON public."ModeloPecaComposicao"
  FOR ALL TO authenticated
  USING (public."ehAdmin"())
  WITH CHECK (public."ehAdmin"());

GRANT SELECT, INSERT, UPDATE, DELETE ON public."ModeloPeca" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."ModeloPecaComposicao" TO authenticated;

-- ---------- 2. PedidoVenda.tipo + origem interno ----------
ALTER TABLE public."PedidoVenda"
  ADD COLUMN IF NOT EXISTS "tipo" TEXT NOT NULL DEFAULT 'pedido_venda';

ALTER TABLE public."PedidoVenda" DROP CONSTRAINT IF EXISTS "PedidoVenda_tipo_check";
ALTER TABLE public."PedidoVenda"
  ADD CONSTRAINT "PedidoVenda_tipo_check"
  CHECK ("tipo" IN ('orcamento', 'pedido_venda', 'consignacao'));

ALTER TABLE public."PedidoVenda" DROP CONSTRAINT IF EXISTS "PedidoVenda_origem_check";
ALTER TABLE public."PedidoVenda"
  ADD CONSTRAINT "PedidoVenda_origem_check"
  CHECK ("origem" IN ('loja', 'marketplace', 'orcamento', 'interno'));

UPDATE public."PedidoVenda"
SET "origem" = 'interno'
WHERE "origem" = 'orcamento';

CREATE INDEX IF NOT EXISTS "idxPedidoVendaTipo" ON public."PedidoVenda"("tipo");

-- ---------- 3. PedidoVendaItem: modeloId + snapshot cálculo ----------
ALTER TABLE public."PedidoVendaItem"
  ADD COLUMN IF NOT EXISTS "modeloId" UUID REFERENCES public."ModeloPeca"("id");

ALTER TABLE public."PedidoVendaItem"
  ADD COLUMN IF NOT EXISTS "dadosCalculo" JSONB;

CREATE INDEX IF NOT EXISTS "idxPedidoVendaItemModelo"
  ON public."PedidoVendaItem"("modeloId")
  WHERE "modeloId" IS NOT NULL;

-- ---------- 4. ConsignacaoItem: vínculo com pedido ----------
ALTER TABLE public."ConsignacaoItem"
  ADD COLUMN IF NOT EXISTS "pedidoVendaId" UUID REFERENCES public."PedidoVenda"("id");

ALTER TABLE public."ConsignacaoItem"
  ADD COLUMN IF NOT EXISTS "pedidoVendaItemId" UUID REFERENCES public."PedidoVendaItem"("id");

CREATE INDEX IF NOT EXISTS "idxConsignacaoItemPedido"
  ON public."ConsignacaoItem"("pedidoVendaId")
  WHERE "pedidoVendaId" IS NOT NULL;

ALTER TABLE public."PedidoVenda"
  ADD COLUMN IF NOT EXISTS "consignacaoId" UUID REFERENCES public."Consignacao"("id");

-- ---------- 5. Status novos + flags ----------
ALTER TABLE public."PedidoVendaStatus"
  ADD COLUMN IF NOT EXISTS "visivelCliente" BOOLEAN NOT NULL DEFAULT true;

INSERT INTO public."PedidoVendaStatus"
  ("codigo", "nome", "ordem", "cor", "travaEdicao", "reservaEstoque", "baixaEstoque", "liberaReserva", "visivelCliente")
VALUES
  ('em_aberto',              'Em aberto',              0,  '#94A3B8', false, false, false, false, false),
  ('aguardando_faturamento', 'Aguardando faturamento', 25, '#F97316', false, false, false, false, true),
  ('faturado',               'Faturado',               28, '#84CC16', true,  false, false, false, true),
  ('finalizado',             'Finalizado',             90, '#64748B', true,  false, false, false, false),
  ('aguardando_marketplace', 'Aguardando marketplace', 5,  '#A855F7', false, false, false, false, true)
ON CONFLICT ("codigo") DO UPDATE SET
  "nome" = EXCLUDED."nome",
  "ordem" = EXCLUDED."ordem",
  "cor" = EXCLUDED."cor",
  "visivelCliente" = EXCLUDED."visivelCliente";

UPDATE public."PedidoVendaStatus" SET "ordem" = 10, "visivelCliente" = true WHERE "codigo" = 'aguardando_pagamento';
UPDATE public."PedidoVendaStatus" SET "ordem" = 20, "visivelCliente" = true WHERE "codigo" = 'pago';
UPDATE public."PedidoVendaStatus" SET "ordem" = 30, "visivelCliente" = true WHERE "codigo" = 'em_producao';
UPDATE public."PedidoVendaStatus" SET "ordem" = 40, "visivelCliente" = true WHERE "codigo" = 'em_separacao';
UPDATE public."PedidoVendaStatus" SET "ordem" = 50, "visivelCliente" = true WHERE "codigo" = 'enviado';
UPDATE public."PedidoVendaStatus" SET "ordem" = 60, "visivelCliente" = true WHERE "codigo" = 'entregue';
UPDATE public."PedidoVendaStatus" SET "ordem" = 100, "visivelCliente" = true WHERE "codigo" = 'cancelado';

-- ---------- 6. Matriz tipo × status ----------
CREATE TABLE IF NOT EXISTS public."PedidoTipoStatus" (
  "tipo"              TEXT NOT NULL CHECK ("tipo" IN ('orcamento', 'pedido_venda', 'consignacao')),
  "statusCodigo"      TEXT NOT NULL REFERENCES public."PedidoVendaStatus"("codigo") ON UPDATE CASCADE,
  "permitido"         BOOLEAN NOT NULL DEFAULT true,
  PRIMARY KEY ("tipo", "statusCodigo")
);

INSERT INTO public."PedidoTipoStatus" ("tipo", "statusCodigo") VALUES
  ('orcamento', 'em_aberto'),
  ('orcamento', 'cancelado'),
  ('pedido_venda', 'aguardando_pagamento'),
  ('pedido_venda', 'pago'),
  ('pedido_venda', 'aguardando_faturamento'),
  ('pedido_venda', 'faturado'),
  ('pedido_venda', 'em_producao'),
  ('pedido_venda', 'em_separacao'),
  ('pedido_venda', 'enviado'),
  ('pedido_venda', 'entregue'),
  ('pedido_venda', 'finalizado'),
  ('pedido_venda', 'cancelado'),
  ('pedido_venda', 'aguardando_marketplace'),
  ('consignacao', 'finalizado'),
  ('consignacao', 'cancelado')
ON CONFLICT DO NOTHING;

ALTER TABLE public."PedidoTipoStatus" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_PedidoTipoStatus" ON public."PedidoTipoStatus";
CREATE POLICY "admin_PedidoTipoStatus" ON public."PedidoTipoStatus"
  FOR ALL TO authenticated
  USING (public."ehAdmin"())
  WITH CHECK (public."ehAdmin"());
DROP POLICY IF EXISTS "leitura_PedidoTipoStatus" ON public."PedidoTipoStatus";
CREATE POLICY "leitura_PedidoTipoStatus" ON public."PedidoTipoStatus"
  FOR SELECT TO authenticated
  USING (true);

GRANT SELECT ON public."PedidoTipoStatus" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."PedidoTipoStatus" TO authenticated;

-- pedidos existentes = pedido_venda
UPDATE public."PedidoVenda" SET "tipo" = 'pedido_venda' WHERE "tipo" IS NULL OR "tipo" = 'pedido_venda';

-- ---------- 7. PortfolioItem.modeloId ----------
ALTER TABLE public."PortfolioItem"
  ADD COLUMN IF NOT EXISTS "modeloId" UUID REFERENCES public."ModeloPeca"("id");

CREATE INDEX IF NOT EXISTS "idxPortfolioItemModelo"
  ON public."PortfolioItem"("modeloId")
  WHERE "modeloId" IS NOT NULL;

NOTIFY pgrst, 'reload schema';
