/**
 * Stub local de Stripe (HTTPS), SuperFrete e Resend (HTTP).
 * Não fala com a internet. O checkout simulado assina um webhook Stripe
 * de teste e devolve o browser para a success_url do app.
 */
import http from 'node:http'
import https from 'node:https'
import fs from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const Stripe = require('stripe')

const HTTP_PORT = Number(process.env.STUB_HTTP_PORT ?? 4010)
const HTTPS_PORT = Number(process.env.STUB_HTTPS_PORT ?? 8443)
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '')
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? 'whsec_local_e2e'
const CERT = process.env.STUB_CERT
const KEY = process.env.STUB_KEY

const emails = []
const sessions = new Map()

function json(res, status, body) {
  const raw = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json',
    'content-length': Buffer.byteLength(raw),
  })
  res.end(raw)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function parseForm(raw) {
  const params = new URLSearchParams(raw)
  const out = {}
  for (const [k, v] of params) out[k] = v
  return out
}

async function assinarWebhook(session) {
  const stripe = new Stripe('sk_test_local_e2e')
  const payload = JSON.stringify({
    id: `evt_local_${session.id}`,
    object: 'event',
    type: 'checkout.session.completed',
    data: {
      object: {
        id: session.id,
        object: 'checkout.session',
        metadata: session.metadata,
        payment_intent: `pi_${session.id}`,
        payment_status: 'paid',
        status: 'complete',
      },
    },
  })
  const header = stripe.webhooks.generateTestHeaderString({
    payload,
    secret: WEBHOOK_SECRET,
  })
  const res = await fetch(`${SITE}/api/webhooks/stripe`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'stripe-signature': header,
    },
    body: payload,
  })
  const text = await res.text()
  return { status: res.status, text }
}

async function handleStripe(req, res) {
  const url = new URL(req.url ?? '/', 'http://stripe.local')
  if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') {
    const form = parseForm(await readBody(req))
    const id = `cs_local_${sessions.size + 1}`
    const session = {
      id,
      object: 'checkout.session',
      mode: 'payment',
      status: 'open',
      payment_status: 'unpaid',
      url: `http://127.0.0.1:${HTTP_PORT}/checkout-simulado?session=${id}`,
      success_url: form.success_url ?? `${SITE}/conta/pedidos?sucesso=1`,
      cancel_url: form.cancel_url ?? `${SITE}/loja/checkout?cancelado=1`,
      metadata: {
        prePedidoId: form['metadata[prePedidoId]'] ?? '',
        metodoPagamento: form['metadata[metodoPagamento]'] ?? '',
      },
    }
    sessions.set(id, session)
    return json(res, 200, session)
  }
  return json(res, 200, { id: 'stub', object: 'stub', url: null })
}

async function handleHttp(req, res) {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${HTTP_PORT}`)

  if (req.method === 'GET' && url.pathname === '/health') {
    return json(res, 200, { ok: true, emails: emails.length, sessions: sessions.size })
  }

  if (req.method === 'GET' && url.pathname === '/inbox') {
    return json(res, 200, emails)
  }

  if (req.method === 'POST' && url.pathname === '/emails') {
    const body = JSON.parse((await readBody(req)) || '{}')
    emails.push({ id: `email_${emails.length + 1}`, ...body, receivedAt: new Date().toISOString() })
    return json(res, 200, { id: emails.at(-1).id })
  }

  if (req.method === 'POST' && url.pathname === '/api/v0/calculator') {
    return json(res, 200, [
      {
        id: '1',
        name: 'PAC',
        company: { name: 'Correios (stub)' },
        price: 18.9,
        delivery_time: 6,
      },
      {
        id: '2',
        name: 'SEDEX',
        company: { name: 'Correios (stub)' },
        price: 32.5,
        delivery_time: 2,
      },
    ])
  }

  if (req.method === 'POST' && url.pathname === '/api/v0/cart') {
    return json(res, 200, { id: `sf_${Date.now()}`, price: 18.9, status: 'pending' })
  }

  if (req.method === 'POST' && url.pathname === '/api/v0/checkout') {
    const body = JSON.parse((await readBody(req)) || '{}')
    const id = body.orders?.[0] ?? 'sf_unknown'
    return json(res, 200, {
      success: true,
      purchase: {
        status: 'paid',
        orders: [
          {
            id,
            tracking: 'BR123456789BR',
            price: 18.9,
            print: { url: `http://127.0.0.1:${HTTP_PORT}/etiqueta.pdf` },
          },
        ],
      },
    })
  }

  if (req.method === 'POST' && url.pathname === '/api/v0/tag/print') {
    return json(res, 200, { url: `http://127.0.0.1:${HTTP_PORT}/etiqueta.pdf` })
  }

  if (req.method === 'GET' && url.pathname === '/checkout-simulado') {
    const session = sessions.get(url.searchParams.get('session') ?? '')
    if (!session) {
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' })
      res.end('<p>Sessão de pagamento local não encontrada.</p>')
      return
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(`<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Pagamento simulado</title></head>
<body>
  <h1>Pagamento simulado (sem Stripe real)</h1>
  <p>Sessão ${session.id}. Pré-pedido ${session.metadata.prePedidoId || '—'}.</p>
  <form method="post" action="/checkout-simulado/pagar">
    <input type="hidden" name="session" value="${session.id}" />
    <button type="submit">Confirmar pagamento de teste</button>
  </form>
</body></html>`)
    return
  }

  if (req.method === 'POST' && url.pathname === '/checkout-simulado/pagar') {
    const form = parseForm(await readBody(req))
    const session = sessions.get(form.session ?? '')
    if (!session) {
      res.writeHead(404)
      res.end('sessão ausente')
      return
    }
    const webhook = await assinarWebhook(session)
    const dest = session.success_url.replace('{CHECKOUT_SESSION_ID}', session.id)
    res.writeHead(303, { location: dest, 'x-webhook-status': String(webhook.status) })
    res.end(webhook.text)
    return
  }

  json(res, 404, { error: `stub sem rota ${req.method} ${url.pathname}` })
}

const httpServer = http.createServer((req, res) => {
  handleHttp(req, res).catch((err) => {
    json(res, 500, { error: err instanceof Error ? err.message : String(err) })
  })
})
httpServer.listen(HTTP_PORT, '127.0.0.1')

if (CERT && KEY && fs.existsSync(CERT) && fs.existsSync(KEY)) {
  const httpsServer = https.createServer(
    { cert: fs.readFileSync(CERT), key: fs.readFileSync(KEY) },
    (req, res) => {
      handleStripe(req, res).catch((err) => {
        json(res, 500, { error: { message: err instanceof Error ? err.message : String(err) } })
      })
    },
  )
  httpsServer.listen(HTTPS_PORT, '127.0.0.1')
}

console.log(`stubs http://127.0.0.1:${HTTP_PORT} https://127.0.0.1:${HTTPS_PORT}`)
