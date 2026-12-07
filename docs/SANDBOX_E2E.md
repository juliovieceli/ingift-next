# Checklist E2E — sandbox Stripe + SuperFrete

Fluxo feliz sem mocks. Pré-requisitos: migration `057` aplicada, env sandbox preenchido,
conta caixa + plano receita em Configurações, remetente/CEP origem preenchidos.

## 1. Stripe (test mode)

1. `PAYMENT_PROVIDER=stripe`, `STRIPE_SECRET_KEY=sk_test_...`
2. Terminal: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`
3. Copiar `whsec_...` → `STRIPE_WEBHOOK_SECRET`
4. Cartão teste: `4242 4242 4242 4242`, qualquer data futura, CVC 123

## 2. SuperFrete (sandbox)

1. `SUPERFRETE_SANDBOX=true` + token de https://sandbox.superfrete.com
2. Carteira sandbox: recarregar com PIX simulado (colar código na barra do browser)
3. Opcional: webhook apontando para `/api/webhooks/frete/superfrete` + `SUPERFRETE_WEBHOOK_SECRET`

## 3. Config no admin

- Conta caixa + plano receita (fechamento)
- CEP origem, pacote padrão, dados completos do remetente

## 4. Fluxo loja

1. Adicionar SKU com `pesoG` e estoque → checkout → cotar frete (API real)
2. Pagar no Stripe Checkout → webhook → pré-pedido `pedido_pago`
3. Admin Pré-pedidos → **Converter** → Pedido em `precisa_nf` + títulos financeiros
4. Avançar status → `precisa_etiqueta` → **Emitir etiqueta SuperFrete**
5. Status vira `pendente_envio`; `providerEnvioId` preenchido; PDF se disponível
6. Webhook `order.posted` (ou simulação) → `enviado`

## 5. Consignação

1. Novo orçamento com itens → **Consignar** (confirmação) → consignação
2. Reverter (sem recebimentos) → volta a orçamento `em_aberto`

## Critérios de pronto

- [ ] Cartão teste → webhook real → `pedido_pago`
- [ ] Converter → títulos receita (+ frete se plano `despesa_frete_cliente`)
- [ ] Etiqueta via API sandbox com `providerEnvioId`
- [ ] Postagem → `enviado`
- [ ] Consignar / reverter orçamento-pedido
- [ ] Nenhum mock no caminho acima
