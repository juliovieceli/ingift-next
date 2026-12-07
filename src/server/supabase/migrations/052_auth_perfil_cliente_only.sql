-- Endurecimento: signup nunca cria admin.
-- Admin só nasce por promoção server-side (API com exigirAdmin + service role).
--
-- Operacional (Dashboard Supabase):
--   Authentication → Providers → Email → desabilitar "Enable sign ups"
--   Cadastro da loja usa service role em /api/auth/conta/cadastro.

CREATE OR REPLACE FUNCTION public."criarPerfilNovoUsuario"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_nome  TEXT;
  v_clienteId UUID;
BEGIN
  -- Nunca confiar em raw_user_meta_data.papel — sempre cliente ativo.
  v_nome := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'nome'), ''),
    NEW.email
  );

  INSERT INTO public."Perfil" ("id", "nomeCompleto", "papel", "ativo")
  VALUES (NEW.id, v_nome, 'cliente', true);

  INSERT INTO public."Cliente" (
    "nome", "email", "telefone", "documento", "authUserId", "enderecoEntrega", "ativo"
  ) VALUES (
    v_nome,
    NEW.email,
    NULLIF(trim(NEW.raw_user_meta_data->>'telefone'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'documento'), ''),
    NEW.id,
    COALESCE(
      CASE
        WHEN NEW.raw_user_meta_data ? 'enderecoEntrega'
          AND jsonb_typeof(NEW.raw_user_meta_data->'enderecoEntrega') = 'object'
        THEN NEW.raw_user_meta_data->'enderecoEntrega'
        ELSE NULL
      END,
      '{}'::jsonb
    ),
    true
  )
  RETURNING "id" INTO v_clienteId;

  RETURN NEW;
END;
$$;
