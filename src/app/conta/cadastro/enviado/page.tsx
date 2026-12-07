'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { authApi } from '@/lib/api'
import { urlLogin } from '@/lib/urlLogin'

function ConteudoEnviado() {
  const params = useSearchParams()
  const email = params.get('email') ?? ''
  const [msg, setMsg] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function reenviar() {
    if (!email) {
      setErro('Informe o e-mail usado no cadastro na tela de login.')
      return
    }
    setEnviando(true)
    setErro('')
    setMsg('')
    try {
      await authApi.reenviarConfirmacao(email)
      setMsg('Se a conta existir e ainda não estiver confirmada, enviamos um novo link.')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao reenviar')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-[var(--texto)]">Verifique seu e-mail</h1>
      <p className="mt-3 text-sm text-[var(--texto-secundario)]">
        Enviamos um link de confirmação
        {email ? (
          <>
            {' '}
            para <strong className="text-[var(--texto)]">{email}</strong>
          </>
        ) : null}
        . Confirme para ativar a conta e comprar na loja.
      </p>
      {msg && <p className="mt-4 text-sm text-green-700">{msg}</p>}
      {erro && <p className="mt-4 text-sm text-red-600">{erro}</p>}
      <div className="mt-6 flex flex-col gap-3">
        <button
          type="button"
          disabled={enviando || !email}
          onClick={reenviar}
          className="rounded-lg border border-[var(--borda)] px-4 py-2 text-sm hover:bg-[var(--superficie)] disabled:opacity-50"
        >
          {enviando ? 'Reenviando…' : 'Reenviar e-mail'}
        </button>
        <Link href={urlLogin()} className="text-sm text-[var(--primaria)] hover:underline">
          Ir para o login
        </Link>
      </div>
    </div>
  )
}

export default function CadastroEnviadoPage() {
  return (
    <Suspense fallback={<div className="px-4 py-16 text-center">Carregando…</div>}>
      <ConteudoEnviado />
    </Suspense>
  )
}
