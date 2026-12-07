function baseUrl() {
  const override = process.env.SUPERFRETE_API_URL?.trim()
  if (override) return override.replace(/\/$/, '')

  const sandbox = process.env.SUPERFRETE_SANDBOX === 'true'
  if (sandbox) {
    return (
      process.env.SUPERFRETE_API_URL_SANDBOX?.trim() ||
      'https://sandbox.superfrete.com'
    ).replace(/\/$/, '')
  }

  return (
    process.env.SUPERFRETE_API_URL_PRODUCTION?.trim() ||
    'https://api.superfrete.com'
  ).replace(/\/$/, '')
}

function headers() {
  const token = process.env.SUPERFRETE_TOKEN
  if (!token) throw new Error('SUPERFRETE_TOKEN não configurada')
  const ua =
    process.env.SUPERFRETE_USER_AGENT?.trim() ||
    'InGift (contato@ingift.com.br)'
  return {
    Authorization: `Bearer ${token}`,
    'User-Agent': ua,
    accept: 'application/json',
    'content-type': 'application/json',
  }
}

async function superfreteRequest(path: string, init?: RequestInit) {
  const res = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: { ...headers(), ...(init?.headers ?? {}) },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg =
      typeof data === 'object' && data && 'message' in data
        ? String((data as { message: string }).message)
        : typeof data === 'object' && data && 'error' in data
          ? String((data as { error: string }).error)
          : `SuperFrete ${res.status}`
    throw new Error(msg)
  }
  return data
}

export async function superfreteCotar(payload: Record<string, unknown>) {
  return superfreteRequest('/api/v0/calculator', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

/** Cria etiqueta em status pending. Retorna { id, price, status }. */
export async function superfreteCriarCarrinho(payload: Record<string, unknown>) {
  return superfreteRequest('/api/v0/cart', {
    method: 'POST',
    body: JSON.stringify(payload),
  }) as Promise<{ id: string; price?: number; status?: string }>
}

/** Paga com saldo e libera etiqueta (released). */
export async function superfreteCheckout(orderIds: string[]) {
  return superfreteRequest('/api/v0/checkout', {
    method: 'POST',
    body: JSON.stringify({ orders: orderIds }),
  }) as Promise<{
    success?: boolean
    purchase?: {
      status?: string
      orders?: Array<{
        id: string
        tracking?: string
        print?: { url?: string }
        price?: number
      }>
    }
  }>
}

/** URL PDF da etiqueta. */
export async function superfretePrint(orderIds: string[]) {
  return superfreteRequest('/api/v0/tag/print', {
    method: 'POST',
    body: JSON.stringify({ orders: orderIds }),
  }) as Promise<{ url?: string }>
}
