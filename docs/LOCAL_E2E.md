# Ambiente local e testes de ponta a ponta

Sobe o InGift sem projeto Supabase, Stripe, SuperFrete ou Resend reais. O banco é o Supabase CLI (Docker). Pagamento, frete e e-mail passam por um stub em `scripts/local/externos.mjs`.

## O que o stub cobre

- **SuperFrete:** `SUPERFRETE_API_URL` aponta para `http://127.0.0.1:4010` (cotação PAC/SEDEX, carrinho, checkout e PDF fictício).
- **Resend:** `RESEND_BASE_URL=http://127.0.0.1:4010`. Os e-mails ficam em `GET /inbox`.
- **Stripe:** o processo do Next confia num certificado local e `api.stripe.com` no `/etc/hosts` cai no stub HTTPS (porta 8443, com redirecionamento da 443). A tela de cartão da Stripe **não** abre. O browser vê uma página “Pagamento simulado” que assina `checkout.session.completed` e chama `/api/webhooks/stripe`.

## O que continua de fora

- Cartão de teste real (`4242…`), 3DS e o Checkout hospedado da Stripe.
- Carteira, PIX simulado e rastreio de verdade da SuperFrete.
- Entrega real de e-mail (nada sai da máquina).
- Nota fiscal, Asaas e a API da Shopee (a calculadora do admin é só conta local).

## Pré-requisitos

Docker em execução e a [Supabase CLI](https://supabase.com/docs/guides/cli). Na primeira vez o `supabase start` baixa as imagens.

Studio, Analytics, Realtime e Edge Functions ficam desligados em `src/server/supabase/config.toml` para o stack caber numa máquina menor. Auth, PostgREST, Storage e Postgres sobem.

## Subir

```bash
bash scripts/local/up.sh
bash scripts/local/dev.sh
```

`up.sh` aplica as migrations, grava `scripts/local/app.env` (gitignored) e roda o seed.

Contas:

| Papel | E-mail | Senha |
| --- | --- | --- |
| Admin | admin@ingift.test | Admin123456 |
| Cliente | cliente@ingift.test | Cliente123456 |

O seed também cria o produto **Chaveiro InGift** (`/loja/chaveiro-ingift`), pedidos em `em_aberto`, `pago`, `precisa_nf` e `enviado`, uma consignação aberta, um título a receber e um pré-pedido `pedido_pago`.

## Playwright

```bash
npx playwright install chromium
npm run e2e
```

Com o app já em `http://127.0.0.1:3000`. Capturas de tela ficam em `e2e/capturas/` (não versionadas). Falhas também geram screenshot em `e2e/test-results/`.

O login do admin e do cliente usa o mesmo modal da home (`/?login=1`). `/admin/login` só redireciona para lá.
