import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'

interface Props {
  href?: string
  onClick?: () => void
  rotulo?: string
  className?: string
  children?: ReactNode
}

export function LinkVoltar({
  href = '/',
  onClick,
  rotulo = 'Voltar',
  className = '',
  children,
}: Props) {
  const classes = `mb-6 inline-flex items-center gap-1 text-sm text-[var(--texto-muted)] transition hover:text-secondary-500 ${className}`
  const conteudo = (
    <>
      <ArrowLeft className="h-4 w-4" />
      {children ?? rotulo}
    </>
  )
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={classes}>
        {conteudo}
      </button>
    )
  }
  return (
    <Link href={href} className={classes}>
      {conteudo}
    </Link>
  )
}
