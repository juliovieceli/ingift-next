import { redirect } from 'next/navigation'
import { urlLogin } from '@/lib/urlLogin'

type Props = {
  searchParams: Promise<{ redirect?: string; confirmado?: string }>
}

/** Login da conta unificado no modal da home. */
export default async function LoginContaRedirect({ searchParams }: Props) {
  const params = await searchParams
  redirect(
    urlLogin({
      redirect: params.redirect,
      confirmado: params.confirmado === '1',
    })
  )
}
