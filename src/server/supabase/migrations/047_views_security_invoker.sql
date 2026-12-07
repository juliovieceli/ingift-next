-- Corrige Advisor CRITICAL: Security Definer View
-- Views públicas passam a respeitar RLS do caller (security_invoker).
-- Exigem GRANT + policies nas tabelas base (anon só vê publicado=true).

-- 1. Ativar security_invoker nas 3 views públicas
ALTER VIEW public."SecaoLandingPublica" SET (security_invoker = on);
ALTER VIEW public."PortfolioItemPublico" SET (security_invoker = on);
ALTER VIEW public."PortfolioGrupoPublico" SET (security_invoker = on);

-- 2. Restaurar SELECT nas bases (007_security_hardening revogou anon em SecaoLanding)
GRANT SELECT ON public."SecaoLanding" TO anon, authenticated;
GRANT SELECT ON public."PortfolioItem" TO anon, authenticated;
GRANT SELECT ON public."PortfolioGrupo" TO anon, authenticated;

-- 3. PortfolioItemGrupo: subquery da view precisa de SELECT sob RLS do caller
GRANT SELECT ON public."PortfolioItemGrupo" TO anon, authenticated;

DROP POLICY IF EXISTS "PortfolioItemGrupo_publico" ON public."PortfolioItemGrupo";
CREATE POLICY "PortfolioItemGrupo_publico" ON public."PortfolioItemGrupo"
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public."PortfolioItem" pi
      WHERE pi."id" = "itemId"
        AND pi."publicado" = true
    )
  );

-- Views continuam com GRANT explícito para a API
GRANT SELECT ON public."SecaoLandingPublica" TO anon, authenticated;
GRANT SELECT ON public."PortfolioItemPublico" TO anon, authenticated;
GRANT SELECT ON public."PortfolioGrupoPublico" TO anon, authenticated;
