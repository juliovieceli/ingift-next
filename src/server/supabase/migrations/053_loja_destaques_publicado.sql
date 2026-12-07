-- Destaque na home; loja lista publicados (disponivelVenda controla compra); grant anon.

ALTER TABLE public."PortfolioItem"
  ADD COLUMN IF NOT EXISTS "destaque" BOOLEAN NOT NULL DEFAULT false;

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
