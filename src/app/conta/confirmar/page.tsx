'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { authApi } from '@/lib/api'
import { urlLogin } from '@/lib/urlLogin'

function ConteudoConfirmar() {
  const params = useSearchParams()
  const router = useRouter()
  const token = params.get('token') ?? ''
  const [erroReq, setErroReq] = useState('')
  const [ok, setOk] = useState(false)
  const erro = token
    ? erroReq
    : 'Link inválido. Solicite um novo e-mail de confirmação.'

  useEffect(() => {
    if (!token) return
    let cancelado = false
    ;(async () => {
      try {
        await authApi.confirmarEmail(token)
        if (cancelado) return
        setOk(true)
        router.replace(urlLogin({ confirmado: true }))
      } catch (err) {
        if (cancelado) return
        setErroReq(err instanceof Error ? err.message : 'Não foi possível confirmar o e-mail')
      }
    })()
    return () => {
      cancelado = true
    }
  }, [token, router])

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-[var(--texto)]">Confirmação de e-mail</h1>
      {!erro && !ok && (
        <p className="mt-3 text-sm text-[var(--texto-secundario)]">Confirmando sua conta…</p>
      )}
      {ok && (
        <p className="mt-3 text-sm text-green-700">E-mail confirmado! Redirecionando para o login…</p>
      )}
      {erro && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-red-600">{erro}</p>
          <Link href={urlLogin()} className="text-sm text-[var(--primaria)] hover:underline">
            Voltar ao login
          </Link>
        </div>
      )}
    </div>
  )
}

export default function ConfirmarEmailPage() {
  return (
    <Suspense fallback={<div className="px-4 py-16 text-center">Carregando…</div>}>
      <ConteudoConfirmar />
    </Suspense>
  )
}
