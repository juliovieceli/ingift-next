'use client'

import { TemaToggle } from '@/componentes/TemaToggle'
import { authApi } from '@/lib/api'
import { useBreakpoint } from '@/hooks/useBreakpoint'
import {
  ArrowLeftRight,
  ClipboardList,
  Cog,
  Handshake,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Palette,
  PenLine,
  Printer,
  ShoppingCart,
  ShoppingBag,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'

const links = [
  { href: '/admin', fim: true, rotulo: 'Dashboard', icone: LayoutDashboard },
  { href: '/admin/pedidos', rotulo: 'Pedidos', icone: ShoppingCart },
  { href: '/admin/pre-pedidos', rotulo: 'Pré-pedidos', icone: ShoppingBag },
  { href: '/admin/clientes', rotulo: 'Clientes', icone: Users },
  { href: '/admin/estoque', rotulo: 'Estoque', icone: Package },
  { href: '/admin/cores', rotulo: 'Cores', icone: Palette },
  { href: '/admin/modelos', rotulo: 'Modelos', icone: ClipboardList },
  { href: '/admin/consignacoes', rotulo: 'Consignações', icone: Handshake },
  { href: '/admin/movimentacoes', rotulo: 'Movimentações', icone: ArrowLeftRight },
  { href: '/admin/financeiro', rotulo: 'Financeiro', icone: Wallet },
  { href: '/admin/impressoras', rotulo: 'Impressoras', icone: Printer },
  { href: '/admin/cms', rotulo: 'Conteúdo', icone: PenLine },
  { href: '/admin/configuracoes', rotulo: 'Configurações', icone: Cog },
]

function ConteudoSidebar({ onNavegar }: { onNavegar?: () => void }) {
  const router = useRouter()
  const pathname = usePathname()

  const sair = async () => {
    await authApi.logout()
    router.push('/')
    router.refresh()
  }

  return (
    <>
      <div className="flex items-center gap-2 border-b border-[var(--borda)] p-4">
        <img src="/marca/logo-placeholder.svg" alt="InGift" className="h-8" decoding="async" />
        <span className="text-sm font-bold text-[var(--texto)]">Admin</span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {links.map(({ href, fim, rotulo, icone: Icone }) => {
          const ativo = fim ? pathname === href : pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavegar}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
                ativo
                  ? 'bg-secondary-500/15 text-secondary-600 dark:text-secondary-400'
                  : 'text-[var(--texto-secundario)] hover:bg-[var(--superficie-elevada)]'
              }`}
            >
              <Icone className="h-4 w-4 shrink-0" />
              {rotulo}
            </Link>
          )
        })}
      </nav>
      <div className="border-t border-[var(--borda)] p-3 space-y-1">
        <Link
          href="/"
          onClick={onNavegar}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--texto-secundario)] hover:bg-[var(--superficie-elevada)]"
        >
          Site
        </Link>
        <button
          type="button"
          onClick={() => sair()}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--texto-secundario)] hover:bg-[var(--superficie-elevada)]"
        >
          <LogOut className="h-4 w-4" />
          Sair
        </button>
      </div>
    </>
  )
}

export function AdminShell({ children }: { children: ReactNode }) {
  const { ehTablet } = useBreakpoint()
  const [menuAberto, setMenuAberto] = useState(false)
  const drawerVisivel = ehTablet && menuAberto
  useEffect(() => {
    if (!drawerVisivel) return
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = anterior
    }
  }, [drawerVisivel])

  const fecharMenu = () => setMenuAberto(false)

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-[var(--borda)] bg-[var(--superficie)] lg:flex">
        <ConteudoSidebar />
      </aside>

      {drawerVisivel && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            className="absolute inset-0 bg-black/50"
            onClick={fecharMenu}
          />
          <aside className="relative flex h-full w-56 max-w-[85vw] flex-col bg-[var(--superficie)] shadow-xl">
            <button
              type="button"
              onClick={fecharMenu}
              className="absolute top-3 right-3 rounded-lg p-1 text-[var(--texto-muted)] hover:bg-[var(--superficie-elevada)]"
              aria-label="Fechar menu"
            >
              <X className="h-5 w-5" />
            </button>
            <ConteudoSidebar onNavegar={fecharMenu} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--borda)] px-4 py-3 md:px-6">
          <div className="flex min-w-0 items-center gap-2">
            {ehTablet && (
              <button
                type="button"
                onClick={() => setMenuAberto(true)}
                className="rounded-lg p-2 text-[var(--texto-secundario)] hover:bg-[var(--superficie-elevada)] lg:hidden"
                aria-label="Abrir menu"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
            <h1 className="truncate text-lg font-semibold text-[var(--texto)]">Painel InGift</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <TemaToggle />
          </div>
        </header>
        <main className="min-w-0 flex-1 overflow-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  )
}
