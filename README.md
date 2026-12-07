# InGift Next

App Next.js (landing, loja, painel admin) com arquitetura **100% server-side** para dados.

## Stack

- Next.js App Router + React 19 + Tailwind 4
- Supabase (`@supabase/ssr` somente no servidor)
- TanStack Query no client (via `/api/*`)
- Stripe Checkout + webhook (sandbox/test mode)
- SuperFrete cotação + etiqueta (sandbox/produção)
- Resend (e-mail de confirmação de cadastro no domínio próprio)

## Configuração

```bash
cp .env.example .env.local
npm install
npm run dev
```

`.env.example` lista cada variável que o código lê, com um valor de exemplo e um comentário. Copie para `.env.local` e substitua os segredos. **Nunca** exponha `SUPABASE_SECRET_KEY` nem `RESEND_API_KEY` no client.

```bash
npm test
npm run lint
```

### Sandbox Stripe + SuperFrete

Checklist completo: [docs/SANDBOX_E2E.md](docs/SANDBOX_E2E.md).

```bash
# Webhook Stripe local
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Confirmação de e-mail: o app envia o link via **Resend** (`RESEND_API_KEY` + `RESEND_FROM` com domínio verificado). O link aponta para `/conta/confirmar` no seu `NEXT_PUBLIC_SITE_URL` — sem templates do Supabase Auth. No painel Supabase, mantenha **Confirm email** ligado no provider Email para bloquear login até a confirmação.

**Auth / segurança:** em Authentication → Providers → Email, mantenha **Enable sign ups** desabilitado. O cadastro da loja usa service role em `/api/auth/conta/cadastro`. Signup direto no Auth nunca cria admin (`052_auth_perfil_cliente_only.sql`); só um admin ativo promove outros em Configurações.

Migrations Supabase: `src/server/supabase/migrations/` (até **057** pipeline loja + remetente frete).

```bash
# A partir de ingift-next/, com Supabase CLI linkado ao mesmo projeto:
npx supabase link --project-ref SEU_REF --workdir src/server
npx supabase db push --workdir src/server
```

## Estrutura

- `src/app/` — rotas (site, loja, conta, admin)
- `src/app/api/` — Route Handlers (único ponto de escrita/leitura para o client)
- `src/server/services/` — chamadas Supabase/RPC
- `src/server/frete/` — SuperFrete (cotar / cart / checkout / print)
- `src/server/pagamento/` — Stripe Checkout + webhook
- `src/server/email/` — envio Resend
- `src/lib/api/` — wrappers `fetch` para componentes client

## Scripts

- `npm run dev` — desenvolvimento
- `npm run build` — build de produção
- `npm run start` — servidor de produção
