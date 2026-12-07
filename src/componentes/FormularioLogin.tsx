'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { authApi } from '@/lib/api'
import { Botao } from '@/componentes/ui/Botao'
import { Input } from '@/componentes/ui/Input'

type Props = {
  redirect?: string | null
  confirmado?: boolean
  onSucesso?: () => void
  onFechar?: () => void
}

export function FormularioLogin({ redirect, confirmado, onSucesso, onFechar }: Props) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [info, setInfo] = useState(
    confirmado ? 'E-mail confirmado com sucesso. Você já pode entrar.' : ''
  )
  const [precisaConfirmar, setPrecisaConfirmar] = useState(false)
  const [reenviando, setReenviando] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function entrar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setInfo('')
    setPrecisaConfirmar(false)
    setEnviando(true)
    try {
      await authApi.loginCliente(email, senha)
      const sessao = await authApi.sessao()
      onSucesso?.()
      onFechar?.()

      if (redirect) {
        router.push(redirect)
      } else if (sessao.logado && sessao.papel === 'admin') {
        router.push('/admin')
      }
      router.refresh()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao entrar'
      setErro(msg)
      if (msg.toLowerCase().includes('não confirmado') || msg.toLowerCase().includes('confirm')) {
        setPrecisaConfirmar(true)
      }
    } finally {
      setEnviando(false)
    }
  }

  async function reenviar() {
    if (!email.trim()) {
      setErro('Informe o e-mail para reenviar a confirmação.')
      return
    }
    setReenviando(true)
    setErro('')
    try {
      await authApi.reenviarConfirmacao(email)
      setInfo('Se a conta existir e ainda não estiver confirmada, enviamos um novo link.')
      setPrecisaConfirmar(false)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao reenviar')
    } finally {
      setReenviando(false)
    }
  }

  return (
    <div>
      <form onSubmit={entrar} className="space-y-4">
        <Input
          rotulo="E-mail"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          rotulo="Senha"
          type="password"
          required
          autoComplete="current-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        {info && <p className="text-sm text-green-700 dark:text-green-400">{info}</p>}
        {erro && <p className="text-sm text-erro">{erro}</p>}
        {precisaConfirmar && (
          <Botao type="button" variante="fantasma" className="w-full" disabled={reenviando} onClick={reenviar}>
            {reenviando ? 'Reenviando…' : 'Reenviar e-mail de confirmação'}
          </Botao>
        )}
        <Botao type="submit" className="w-full" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </Botao>
      </form>
      <p className="mt-4 text-center text-sm text-[var(--texto-secundario)]">
        Não tem conta?{' '}
        <Link href="/conta/cadastro" className="text-secondary-600 hover:underline dark:text-secondary-400">
          Cadastre-se
        </Link>
      </p>
    </div>
  )
}
