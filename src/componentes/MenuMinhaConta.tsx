'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useAoMudar } from '@/hooks/useAoMudar'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { authApi, type SessaoPublica } from '@/lib/api'
import { ModalLogin } from '@/componentes/ModalLogin'

export function MenuMinhaConta() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [sessao, setSessao] = useState<SessaoPublica | null>(null)
  const [aberto, setAberto] = useState(false)
  const [loginManual, setLoginManual] = useState(false)
  const [ignorarQuery, setIgnorarQuery] = useState(false)
  const [redirectManual, setRedirectManual] = useState<string | null>(null)
  const [confirmadoManual, setConfirmadoManual] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const queryLogin = searchParams.get('login') === '1'

  useAoMudar([queryLogin], () => {
    if (!queryLogin) setIgnorarQuery(false)
  })

  const loginAberto = loginManual || (queryLogin && !ignorarQuery && !sessao?.logado)
  const loginRedirect = loginManual ? redirectManual : searchParams.get('redirect')
  const loginConfirmado = loginManual ? confirmadoManual : searchParams.get('confirmado') === '1'

  async function carregarSessao() {
    try {
      const s = await authApi.sessao()
      setSessao(s)
    } catch {
      setSessao({ logado: false })
    }
  }

  useEffect(() => {
    let cancelado = false
    authApi
      .sessao()
      .then((s) => {
        if (!cancelado) setSessao(s)
      })
      .catch(() => {
        if (!cancelado) setSessao({ logado: false })
      })
    return () => {
      cancelado = true
    }
  }, [])

  useEffect(() => {
    if (!queryLogin || !sessao?.logado) return
    const dest = searchParams.get('redirect')
    if (dest) {
      router.replace(dest)
      return
    }
    if (sessao.papel === 'admin') {
      router.replace('/admin')
      return
    }
    router.replace(pathname || '/')
  }, [queryLogin, searchParams, sessao, router, pathname])

  useEffect(() => {
    if (!aberto) return
    function onPointer(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setAberto(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [aberto])

  function limparQueryLogin() {
    if (searchParams.get('login') !== '1') return
    const next = new URLSearchParams(searchParams.toString())
    next.delete('login')
    next.delete('redirect')
    next.delete('confirmado')
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname || '/')
  }

  function fecharLogin() {
    setLoginManual(false)
    setIgnorarQuery(true)
    limparQueryLogin()
  }

  async function sair() {
    setAberto(false)
    await authApi.logout()
    setSessao({ logado: false })
    router.refresh()
    router.push('/')
  }

  const itemClass =
    'block w-full px-3 py-2 text-left text-sm text-[var(--texto)] hover:bg-[var(--borda)]/40'

  if (!sessao) {
    return (
      <span className="text-sm text-[var(--texto-secundario)] opacity-60" aria-hidden>
        Conta
      </span>
    )
  }

  if (!sessao.logado) {
    return (
      <>
        <div className="flex items-center gap-2">
          <Link
            href="/conta/cadastro"
            className="hidden text-sm text-[var(--texto-secundario)] hover:text-secondary-500 sm:inline"
          >
            Criar conta
          </Link>
          <button
            type="button"
            onClick={() => {
              setRedirectManual(null)
              setConfirmadoManual(false)
              setIgnorarQuery(false)
              setLoginManual(true)
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-secondary-500 px-3 py-1.5 text-sm font-medium text-[var(--secundaria-fg)] transition hover:bg-secondary-400"
          >
            Entrar
          </button>
        </div>
        <ModalLogin
          aberto={loginAberto}
          onFechar={fecharLogin}
          redirect={loginRedirect}
          confirmado={loginConfirmado}
          onSucesso={() => {
            void carregarSessao()
          }}
        />
      </>
    )
  }

  const ehAdmin = sessao.papel === 'admin'
  const rotulo = sessao.nome?.split(' ')[0] || 'Minha conta'

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={aberto}
        aria-haspopup="menu"
        onClick={() => setAberto((v) => !v)}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--texto-secundario)] hover:text-secondary-500"
      >
        <span className="max-w-[9rem] truncate">{rotulo}</span>
        <span aria-hidden className="text-xs opacity-70">
          ▾
        </span>
      </button>
      {aberto && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 min-w-[13rem] rounded-lg border border-[var(--borda)] bg-[var(--superficie)] py-1 shadow-lg"
        >
          <Link
            role="menuitem"
            href="/conta/perfil"
            className={itemClass}
            onClick={() => setAberto(false)}
          >
            Meu perfil
          </Link>
          <Link
            role="menuitem"
            href="/conta/pedidos"
            className={itemClass}
            onClick={() => setAberto(false)}
          >
            Minhas compras
          </Link>
          {ehAdmin && (
            <>
              <div className="my-1 border-t border-[var(--borda)]" />
              <Link
                role="menuitem"
                href="/"
                className={itemClass}
                onClick={() => setAberto(false)}
              >
                Site
              </Link>
              <Link
                role="menuitem"
                href="/admin"
                className={itemClass}
                onClick={() => setAberto(false)}
              >
                Painel administrativo
              </Link>
            </>
          )}
          <div className="my-1 border-t border-[var(--borda)]" />
          <button type="button" role="menuitem" className={itemClass} onClick={sair}>
            Sair
          </button>
        </div>
      )}
    </div>
  )
}
