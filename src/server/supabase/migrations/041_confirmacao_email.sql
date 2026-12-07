-- Tokens de confirmação de e-mail (envio via Resend; validação no app)

CREATE TABLE IF NOT EXISTS public."ConfirmacaoEmail" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  "tokenHash" TEXT NOT NULL UNIQUE,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "usedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idxConfirmacaoEmailUserId"
  ON public."ConfirmacaoEmail" ("userId");

CREATE INDEX IF NOT EXISTS "idxConfirmacaoEmailExpiresAt"
  ON public."ConfirmacaoEmail" ("expiresAt");

ALTER TABLE public."ConfirmacaoEmail" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ConfirmacaoEmail" FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public."ConfirmacaoEmail" FROM PUBLIC;
GRANT ALL ON public."ConfirmacaoEmail" TO service_role;
