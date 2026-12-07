import { NextResponse } from 'next/server'
import { ErroAuth } from '@/server/auth'

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status })
}

export function erro(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

function mensagemDeErro(e: unknown): string {
  if (e instanceof Error && e.message) return e.message
  if (typeof e === 'object' && e !== null && 'message' in e) {
    const m = String((e as { message?: unknown }).message ?? '').trim()
    const d = String((e as { details?: unknown }).details ?? '').trim()
    if (m && d && d !== m) return `${m} (${d})`
    if (m) return m
    if (d) return d
  }
  return 'Erro interno'
}

export function tratarErro(e: unknown) {
  if (e instanceof ErroAuth) {
    return erro(e.message, e.status)
  }
  console.error(e)
  return erro(mensagemDeErro(e), 500)
}
