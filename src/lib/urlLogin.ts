/** URL da home que abre o modal de login. */
export function urlLogin(opts?: { redirect?: string; confirmado?: boolean }) {
  const p = new URLSearchParams()
  p.set('login', '1')
  if (opts?.redirect) p.set('redirect', opts.redirect)
  if (opts?.confirmado) p.set('confirmado', '1')
  return `/?${p.toString()}`
}
