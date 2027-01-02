import { coworkerReturn, returnCookie } from './lib/coworkerReturn'
import { NextResponse, type NextRequest } from 'next/server'
import { languageCookie, localized, preferredLanguage, translatedPaths } from './lib/locales'
import { updateSession } from './utils/supabase/middleware'

const PUBLIC_READ_APIS = new Set([
  '/api/models',
  '/api/releases/latest',
  '/api/desktop/config',
])

function allowedOrigin(request: NextRequest): string {
  const origin = (request.headers.get('origin') || '').trim()
  const selfOrigin = request.nextUrl.origin
  if (!origin) return selfOrigin
  if (origin === selfOrigin) return origin
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin
  if (origin === 'null' || origin.startsWith('app://')) return origin
  const extra = (process.env.ALLOWED_CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
  if (extra.includes(origin)) return origin
  return selfOrigin
}

function corsHeaders(request: NextRequest): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': allowedOrigin(request),
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  const pending = coworkerReturn(request.cookies.get(returnCookie)?.value)
  if (pathname === '/' && pending && request.nextUrl.searchParams.has('code')) {
    const target = request.nextUrl.clone()
    target.pathname = '/auth/callback'
    target.searchParams.set('next', pending)
    const response = NextResponse.redirect(target)
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  }

  if (translatedPaths.some(section => section === pathname)) {
    // Respect an explicit English link regardless of browser preferences.
    if (request.method !== 'GET' || request.nextUrl.searchParams.get('lang') === 'en') {
      return NextResponse.next()
    }
    const lang = preferredLanguage(request.cookies.get(languageCookie)?.value, request.headers.get('accept-language'))
    const target = request.nextUrl.clone()
    target.pathname = localized(lang, pathname)
    const response = lang === 'en' ? NextResponse.next() : NextResponse.redirect(target, 307)
    response.headers.append('Vary', 'Accept-Language, Cookie')
    if (lang !== 'en') response.headers.set('Cache-Control', 'private, no-store')
    return response
  }

  // Billing providers call these machine-to-machine endpoints without a
  // Supabase user session. Each route verifies its provider signature.
  if (pathname === '/api/webhooks/freemius' || pathname === '/api/webhooks/paddle') {
    return NextResponse.next()
  }

  // Desktop app (Tauri/Electron dev server, future https origin) calls
  // /api/* cross-origin: answer preflights + tag API responses with CORS.
  if (pathname.startsWith('/api/')) {
    if (request.method === 'OPTIONS') {
      return new NextResponse(null, { status: 204, headers: corsHeaders(request) })
    }
    // Public read-only API endpoints, contact voice session/handoff, creator applications and Milo signups stay fast
    // without making an external Supabase session check per request.
    if (
      (request.method === 'GET' && PUBLIC_READ_APIS.has(pathname)) ||
      (request.method === 'POST' &&
        (pathname === '/api/creators/apply' ||
          pathname === '/api/milo/waitlist' ||
          pathname === '/api/contact/voice-session' ||
          pathname === '/api/contact/handoff'))
    ) {
      const res = NextResponse.next()
      const headers = corsHeaders(request)
      for (const [k, v] of Object.entries(headers)) res.headers.set(k, v)
      return res
    }
    const res = await updateSession(request)
    const headers = corsHeaders(request)
    for (const [k, v] of Object.entries(headers)) res.headers.set(k, v)
    return res
  }

  return await updateSession(request)
}

export const config = {
  // Next requires literal matchers. Only negotiate unprefixed translated paths.
  matcher: [
    '/', '/milo', '/products', '/browser', '/download', '/use-cases', '/pricing', '/company', '/company/about', '/news', '/contact', '/contact/sales',
    '/dashboard/:path*',
    '/admin/:path*',
    '/onboarding/:path*',
    '/auth/:path*',
    '/api/((?!webhooks/infra).*)',
  ],
}
