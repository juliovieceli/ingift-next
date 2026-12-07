import type { Metadata } from 'next'
import { AdminShell } from './AdminShell'
import { robotsPrivado } from '@/lib/seo'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Painel administrativo',
  robots: robotsPrivado,
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>
}
