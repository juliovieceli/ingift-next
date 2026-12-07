import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

function assinarReducao(ouvir: () => void) {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  media.addEventListener('change', ouvir)
  return () => media.removeEventListener('change', ouvir)
}

function lerReducao() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function useScrollReveal<T extends HTMLElement = HTMLDivElement>(threshold = 0.12) {
  const ref = useRef<T>(null)
  const [revelado, setRevelado] = useState(false)
  const reduzir = useSyncExternalStore(assinarReducao, lerReducao, () => false)

  useEffect(() => {
    if (reduzir) return
    const el = ref.current
    if (!el) return

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRevelado(true)
          obs.disconnect()
        }
      },
      { threshold, rootMargin: '0px 0px -40px 0px' },
    )

    obs.observe(el)
    return () => obs.disconnect()
  }, [threshold, reduzir])

  const visivel = reduzir || revelado

  return { ref, visivel, className: visivel ? 'reveal reveal-visible' : 'reveal' }
}
