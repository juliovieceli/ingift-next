-- Portfólio como loja: slug, preço, estoque, flag de venda; frete fixo; catálogo público.

-- =============================================================
-- 1. PortfolioItem — campos de venda
-- =============================================================
ALTER TABLE public."PortfolioItem"
  ADD COLUMN IF NOT EXISTS "slug" TEXT,
  ADD COLUMN IF NOT EXISTS "preco" NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "estoqueDisponivel" INT,
  ADD COLUMN IF NOT EXISTS "disponivelVenda" BOOLEAN NOT NULL DEFAULT false;

-- Slugs a partir do título para itens existentes (únicos)
UPDATE public."PortfolioItem" pi
SET "slug" = lower(regexp_replace(
  regexp_replace(trim(pi."titulo"), '[^a-zA-Z0-9]+', '-', 'g'),
  '(^-|-$)', '', 'g'
)) || '-' || substr(replace(pi."id"::text, '-', ''), 1, 8)
WHERE pi."slug" IS NULL;

ALTER TABLE public."PortfolioItem"
  ALTER COLUMN "slug" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_portfolio_item_slug"
  ON public."PortfolioItem"("slug");

-- =============================================================
-- 2. View pública
-- =============================================================
DROP VIEW IF EXISTS public."PortfolioItemPublico";

CREATE VIEW public."PortfolioItemPublico" AS
  SELECT
    pi."id",
    pi."titulo",
    pi."descricao",
    pi."urlsImagem",
    pi."urlLoja",
    pi."slug",
    pi."preco",
    pi."estoqueDisponivel",
    pi."disponivelVenda",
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

-- =============================================================
-- 3. Frete fixo em SistemaConfiguracao
-- =============================================================
ALTER TABLE public."SistemaConfiguracao"
  ADD COLUMN IF NOT EXISTS "freteFixo" NUMERIC(12,2) NOT NULL DEFAULT 0;

-- =============================================================
-- 4. RPC catálogo loja
-- =============================================================
CREATE OR REPLACE FUNCTION public."listarItensLojaPublicos"()
RETURNS TABLE(
  "id"                UUID,
  "titulo"            TEXT,
  "descricao"         TEXT,
  "urlsImagem"        TEXT[],
  "slug"              TEXT,
  "preco"             NUMERIC,
  "estoqueDisponivel" INT,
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
    pi."estoqueDisponivel",
    pi."ordem",
    COALESCE(
      (SELECT array_agg(pig."grupoId" ORDER BY pig."grupoId")
       FROM public."PortfolioItemGrupo" pig
       WHERE pig."itemId" = pi."id"),
      '{}'::UUID[]
    ) AS "grupoIds"
  FROM public."PortfolioItem" pi
  WHERE pi."publicado" = true
    AND pi."disponivelVenda" = true
  ORDER BY pi."ordem", pi."titulo";
$$;

GRANT EXECUTE ON FUNCTION public."listarItensLojaPublicos"() TO authenticated;
