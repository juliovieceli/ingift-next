import { redirect } from 'next/navigation'
import { urlLogin } from '@/lib/urlLogin'

type Props = {
  searchParams: Promise<{ redirect?: string }>
}

/** Login admin unificado no modal da home. */
export default async function AdminLoginRedirect({ searchParams }: Props) {
  const params = await searchParams
  redirect(urlLogin({ redirect: params.redirect || '/admin' }))
}
