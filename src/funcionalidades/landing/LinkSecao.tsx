'use client'

import { type ReactNode, type MouseEvent } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { scrollParaSecao } from './scrollSecao'

interface Props {
  id: string
  children: ReactNode
  className?: string
}

export function LinkSecao({ id, children, className }: Props) {
  const pathname = usePathname()
  const router = useRouter()

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()

    if (pathname !== '/') {
      router.push(`/#${id}`)
      return
    }

    window.history.replaceState(null, '', `#${id}`)
    scrollParaSecao(id)
  }

  return (
    <a href={`/#${id}`} onClick={handleClick} className={className}>
      {children}
    </a>
  )
}
