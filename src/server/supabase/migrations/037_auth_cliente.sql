-- Auth de cliente da loja: ehCliente(), Perfil.papel=cliente, Cliente.authUserId + endereço.

-- =============================================================
-- 1. Colunas em Cliente
-- =============================================================
ALTER TABLE public."Cliente"
  ADD COLUMN IF NOT EXISTS "authUserId" UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "enderecoEntrega" JSONB NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS "idxClienteAuthUserId" ON public."Cliente"("authUserId");

-- =============================================================
-- 2. ehCliente()
-- =============================================================
CREATE OR REPLACE FUNCTION public."ehCliente"()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public."Perfil"
    WHERE "id" = auth.uid() AND "papel" = 'cliente' AND "ativo" = true
  );
$$;

GRANT EXECUTE ON FUNCTION public."ehCliente"() TO authenticated;

-- =============================================================
-- 3. Trigger de signup: admin (legado) ou cliente (loja)
-- =============================================================
CREATE OR REPLACE FUNCTION public."criarPerfilNovoUsuario"()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_papel TEXT;
  v_ativo BOOLEAN;
  v_nome  TEXT;
  v_clienteId UUID;
BEGIN
  v_papel := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'papel'), ''), 'admin');
  IF v_papel NOT IN ('admin', 'cliente') THEN
    v_papel := 'admin';
  END IF;

  v_ativo := (v_papel = 'cliente');
  v_nome := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'nome'), ''),
    NEW.email
  );

  INSERT INTO public."Perfil" ("id", "nomeCompleto", "papel", "ativo")
  VALUES (NEW.id, v_nome, v_papel, v_ativo);

  IF v_papel = 'cliente' THEN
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
  END IF;

  RETURN NEW;
END;
$$;

-- =============================================================
-- 4. RLS: cliente acessa o próprio Cliente / pedidos
-- =============================================================
DROP POLICY IF EXISTS "Cliente_proprio_select" ON public."Cliente";
CREATE POLICY "Cliente_proprio_select" ON public."Cliente"
  FOR SELECT USING (
    public."ehAdmin"()
    OR ("authUserId" IS NOT NULL AND "authUserId" = auth.uid())
  );

DROP POLICY IF EXISTS "Cliente_proprio_update" ON public."Cliente";
CREATE POLICY "Cliente_proprio_update" ON public."Cliente"
  FOR UPDATE USING (
    public."ehAdmin"()
    OR ("authUserId" IS NOT NULL AND "authUserId" = auth.uid())
  )
  WITH CHECK (
    public."ehAdmin"()
    OR ("authUserId" IS NOT NULL AND "authUserId" = auth.uid())
  );

-- Pedidos do próprio cliente (leitura)
DROP POLICY IF EXISTS "PedidoVenda_cliente_select" ON public."PedidoVenda";
CREATE POLICY "PedidoVenda_cliente_select" ON public."PedidoVenda"
  FOR SELECT USING (
    public."ehAdmin"()
    OR EXISTS (
      SELECT 1 FROM public."Cliente" c
      WHERE c."id" = "PedidoVenda"."clienteId"
        AND c."authUserId" = auth.uid()
    )
  );

DROP POLICY IF EXISTS "PedidoVendaItem_cliente_select" ON public."PedidoVendaItem";
CREATE POLICY "PedidoVendaItem_cliente_select" ON public."PedidoVendaItem"
  FOR SELECT USING (
    public."ehAdmin"()
    OR EXISTS (
      SELECT 1
      FROM public."PedidoVenda" pv
      JOIN public."Cliente" c ON c."id" = pv."clienteId"
      WHERE pv."id" = "PedidoVendaItem"."pedidoVendaId"
        AND c."authUserId" = auth.uid()
    )
  );

DROP POLICY IF EXISTS "PedidoVendaPagamento_cliente_select" ON public."PedidoVendaPagamento";
CREATE POLICY "PedidoVendaPagamento_cliente_select" ON public."PedidoVendaPagamento"
  FOR SELECT USING (
    public."ehAdmin"()
    OR EXISTS (
      SELECT 1
      FROM public."PedidoVenda" pv
      JOIN public."Cliente" c ON c."id" = pv."clienteId"
      WHERE pv."id" = "PedidoVendaPagamento"."pedidoVendaId"
        AND c."authUserId" = auth.uid()
    )
  );

DROP POLICY IF EXISTS "PedidoVendaStatusHistorico_cliente_select" ON public."PedidoVendaStatusHistorico";
CREATE POLICY "PedidoVendaStatusHistorico_cliente_select" ON public."PedidoVendaStatusHistorico"
  FOR SELECT USING (
    public."ehAdmin"()
    OR EXISTS (
      SELECT 1
      FROM public."PedidoVenda" pv
      JOIN public."Cliente" c ON c."id" = pv."clienteId"
      WHERE pv."id" = "PedidoVendaStatusHistorico"."pedidoVendaId"
        AND c."authUserId" = auth.uid()
    )
  );

-- =============================================================
-- 5. RPCs de perfil / endereço
-- =============================================================
CREATE OR REPLACE FUNCTION public."atualizarPerfilCliente"(
  p_nome      TEXT DEFAULT NULL,
  p_telefone  TEXT DEFAULT NULL,
  p_documento TEXT DEFAULT NULL,
  p_email     TEXT DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_clienteId UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF NOT (public."ehCliente"() OR public."ehAdmin"()) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  SELECT "id" INTO v_clienteId
  FROM public."Cliente"
  WHERE "authUserId" = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cliente não vinculado ao usuário';
  END IF;

  UPDATE public."Cliente" SET
    "nome" = COALESCE(NULLIF(trim(p_nome), ''), "nome"),
    "telefone" = CASE WHEN p_telefone IS NULL THEN "telefone" ELSE NULLIF(trim(p_telefone), '') END,
    "documento" = CASE WHEN p_documento IS NULL THEN "documento" ELSE NULLIF(trim(p_documento), '') END,
    "email" = CASE WHEN p_email IS NULL THEN "email" ELSE NULLIF(trim(p_email), '') END,
    "atualizadoPor" = auth.uid()
  WHERE "id" = v_clienteId;

  UPDATE public."Perfil" SET
    "nomeCompleto" = COALESCE(NULLIF(trim(p_nome), ''), "nomeCompleto")
  WHERE "id" = auth.uid()
    AND p_nome IS NOT NULL
    AND length(trim(p_nome)) > 0;

  RETURN v_clienteId;
END;
$$;

CREATE OR REPLACE FUNCTION public."salvarEnderecoPadrao"(
  p_endereco JSONB
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_clienteId UUID;
  v_cep TEXT;
  v_uf  TEXT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF NOT (public."ehCliente"() OR public."ehAdmin"()) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF p_endereco IS NULL OR jsonb_typeof(p_endereco) <> 'object' THEN
    RAISE EXCEPTION 'enderecoEntrega inválido';
  END IF;

  v_cep := NULLIF(trim(p_endereco->>'cep'), '');
  v_uf  := NULLIF(trim(p_endereco->>'uf'), '');

  IF NULLIF(trim(p_endereco->>'logradouro'), '') IS NULL
     OR NULLIF(trim(p_endereco->>'numero'), '') IS NULL
     OR NULLIF(trim(p_endereco->>'bairro'), '') IS NULL
     OR NULLIF(trim(p_endereco->>'cidade'), '') IS NULL
     OR v_uf IS NULL
     OR v_cep IS NULL THEN
    RAISE EXCEPTION 'Endereço incompleto (cep, logradouro, numero, bairro, cidade, uf)';
  END IF;

  SELECT "id" INTO v_clienteId
  FROM public."Cliente"
  WHERE "authUserId" = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cliente não vinculado ao usuário';
  END IF;

  UPDATE public."Cliente" SET
    "enderecoEntrega" = jsonb_build_object(
      'cep', v_cep,
      'logradouro', trim(p_endereco->>'logradouro'),
      'numero', trim(p_endereco->>'numero'),
      'complemento', NULLIF(trim(COALESCE(p_endereco->>'complemento', '')), ''),
      'bairro', trim(p_endereco->>'bairro'),
      'cidade', trim(p_endereco->>'cidade'),
      'uf', upper(v_uf)
    ),
    "atualizadoPor" = auth.uid()
  WHERE "id" = v_clienteId;

  RETURN v_clienteId;
END;
$$;

GRANT EXECUTE ON FUNCTION public."atualizarPerfilCliente"(TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public."salvarEnderecoPadrao"(JSONB) TO authenticated;
