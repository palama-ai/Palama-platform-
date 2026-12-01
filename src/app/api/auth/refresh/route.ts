import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

/**
 * POST /api/auth/refresh — Stateless Supabase refresh-token exchange for native clients
 * (Palama Browser & Palama Co-Worker). Does not mutate browser cookies.
 */
export async function POST(request: Request) {
  let body: { refresh_token?: unknown } | null = null
  try {
    body = (await request.json()) as { refresh_token?: unknown }
  } catch {
    body = null
  }

  const refreshToken = typeof body?.refresh_token === 'string' ? body.refresh_token.trim() : ''
  if (!refreshToken || refreshToken.length < 10 || refreshToken.length > 4096) {
    return NextResponse.json(
      { error: 'Missing or invalid refresh_token.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim()
  const anonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim()

  if (!supabaseUrl || !anonKey) {
    return NextResponse.json(
      { error: 'Auth service is not configured.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  try {
    const supabase = createClient(supabaseUrl, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })

    const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken })
    if (error || !data.session?.access_token) {
      return NextResponse.json(
        { error: error?.message || 'Session expired. Please sign in again.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      )
    }

    return NextResponse.json(
      {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token || refreshToken,
        expires_at: data.session.expires_at ?? null,
        email: data.user?.email ?? data.session.user?.email ?? null,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to refresh session.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
