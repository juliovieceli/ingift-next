import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

function redirectLogin(request: NextRequest, redirectPath?: string) {
  const url = request.nextUrl.clone()
  url.pathname = '/'
  url.search = ''
  url.searchParams.set('login', '1')
  if (redirectPath) url.searchParams.set('redirect', redirectPath)
  return NextResponse.redirect(url)
}

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  if (pathname.startsWith('/admin/login') || pathname === '/conta/login') {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (user) {
      const { data: perfil } = await supabase
        .from('Perfil')
        .select('papel, ativo')
        .eq('id', user.id)
        .single()
      if (perfil?.papel === 'admin' && perfil.ativo) {
        const dest = request.nextUrl.searchParams.get('redirect') || '/admin'
        const url = request.nextUrl.clone()
        url.pathname = dest.startsWith('/') ? dest : '/admin'
        url.search = ''
        return NextResponse.redirect(url)
      }
    }
    const redirect =
      request.nextUrl.searchParams.get('redirect') ||
      (pathname.startsWith('/admin') ? '/admin' : undefined)
    return redirectLogin(request, redirect ?? undefined)
  }

  if (pathname.startsWith('/admin')) {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return redirectLogin(request, pathname)
    }
    const { data: perfil } = await supabase
      .from('Perfil')
      .select('papel, ativo')
      .eq('id', user.id)
      .single()
    if (!perfil || perfil.papel !== 'admin' || !perfil.ativo) {
      await supabase.auth.signOut()
      return redirectLogin(request, pathname)
    }
  }

  if (
    pathname.startsWith('/conta') &&
    !pathname.startsWith('/conta/cadastro') &&
    !pathname.startsWith('/conta/confirmar')
  ) {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return redirectLogin(request, pathname)
    }
  }

  if (pathname.startsWith('/loja/checkout')) {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return redirectLogin(request, '/loja/checkout')
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/admin/:path*', '/conta/:path*', '/loja/checkout'],
}
