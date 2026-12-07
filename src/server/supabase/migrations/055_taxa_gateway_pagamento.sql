-- Taxas de gateway (presencial) para precificação da calculadora.
-- Seed: Stripe Cartão (padrão) + Stripe Pix.

CREATE TABLE IF NOT EXISTS public."TaxaGatewayPagamento" (
  "id"               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "nome"             TEXT NOT NULL,
  "provedor"         TEXT NOT NULL CHECK ("provedor" IN ('stripe', 'asaas', 'outro')),
  "metodo"           TEXT NOT NULL CHECK ("metodo" IN ('cartao', 'pix', 'boleto', 'outro')),
  "percentual"       NUMERIC(8,6) NOT NULL DEFAULT 0 CHECK ("percentual" >= 0 AND "percentual" < 0.95),
  "taxaFixa"         NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK ("taxaFixa" >= 0),
  "padraoPresencial" BOOLEAN NOT NULL DEFAULT false,
  "ativo"            BOOLEAN NOT NULL DEFAULT true,
  "criadoEm"         TIMESTAMPTZ NOT NULL DEFAULT now(),
  "atualizadoEm"     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "uqTaxaGatewayProvedorMetodo"
  ON public."TaxaGatewayPagamento"("provedor", "metodo");

CREATE INDEX IF NOT EXISTS "idxTaxaGatewayAtivo"
  ON public."TaxaGatewayPagamento"("ativo", "padraoPresencial");

-- No máximo um padrão presencial ativo
CREATE UNIQUE INDEX IF NOT EXISTS "uqTaxaGatewayPadraoPresencial"
  ON public."TaxaGatewayPagamento"("padraoPresencial")
  WHERE "padraoPresencial" = true AND "ativo" = true;

DROP TRIGGER IF EXISTS "trgTaxaGatewayAtualizado" ON public."TaxaGatewayPagamento";
CREATE TRIGGER "trgTaxaGatewayAtualizado" BEFORE UPDATE ON public."TaxaGatewayPagamento"
  FOR EACH ROW EXECUTE FUNCTION public."atualizarTimestamp"();

ALTER TABLE public."TaxaGatewayPagamento" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "TaxaGatewayPagamento_admin" ON public."TaxaGatewayPagamento";
CREATE POLICY "TaxaGatewayPagamento_admin" ON public."TaxaGatewayPagamento"
  FOR ALL USING (public."ehAdmin"()) WITH CHECK (public."ehAdmin"());

GRANT SELECT, INSERT, UPDATE, DELETE ON public."TaxaGatewayPagamento" TO authenticated;

-- Snapshot nos modelos (itens de pedido guardam taxa em dadosCalculo JSON)
ALTER TABLE public."ModeloPeca"
  ADD COLUMN IF NOT EXISTS "taxaGatewayPercentual" NUMERIC(8,6) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "taxaGatewayFixa" NUMERIC(12,2) NOT NULL DEFAULT 0;

-- Seed Stripe (placeholder — ajustar taxas reais em Configurações)
INSERT INTO public."TaxaGatewayPagamento" ("nome", "provedor", "metodo", "percentual", "taxaFixa", "padraoPresencial", "ativo")
VALUES
  ('Stripe Cartão', 'stripe', 'cartao', 0.0399, 0.39, true, true),
  ('Stripe Pix', 'stripe', 'pix', 0.0099, 0, false, true)
ON CONFLICT ("provedor", "metodo") DO NOTHING;
