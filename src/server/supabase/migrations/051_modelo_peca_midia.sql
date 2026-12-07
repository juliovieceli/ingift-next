-- Mídia e link de arquivo 3D em ModeloPeca.

ALTER TABLE public."ModeloPeca"
  ADD COLUMN IF NOT EXISTS "urlModelo" TEXT,
  ADD COLUMN IF NOT EXISTS "urlsImagem" TEXT[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public."ModeloPeca"."urlModelo" IS 'Link externo do arquivo 3D (Drive, Printables, etc.)';
COMMENT ON COLUMN public."ModeloPeca"."urlsImagem" IS 'URLs públicas das fotos de referência no storage';
