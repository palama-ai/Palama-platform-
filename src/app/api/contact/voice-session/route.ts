import { NextResponse } from 'next/server'
import { checkRateLimit, clientIdentifier } from '@/lib/security'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const ip = clientIdentifier(request)
  const rl = checkRateLimit(`contact-voice-agent:${ip}`, 20, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Please wait a moment before starting another call.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const deepgramKey = (process.env.DEEPGRAM_API_KEY || '').trim()
  if (!deepgramKey) {
    return NextResponse.json(
      { error: 'Voice advisory is temporarily unavailable.' },
      { status: 503 }
    )
  }

  try {
    const grantRes = await fetch('https://api.deepgram.com/v1/auth/grant', {
      method: 'POST',
      headers: {
        Authorization: `Token ${deepgramKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl_seconds: 60 }),
      signal: AbortSignal.timeout(10_000),
    })

    if (!grantRes.ok) {
      const detail = await grantRes.text().catch(() => '')
      console.error('Deepgram auth grant failed:', grantRes.status, detail.slice(0, 200))
      return NextResponse.json(
        { error: 'Voice advisory is temporarily unavailable.' },
        { status: 502 }
      )
    }

    const data = await grantRes.json()
    const accessToken = typeof data?.access_token === 'string' ? data.access_token : ''
    if (!accessToken) {
      return NextResponse.json(
        { error: 'Voice advisory is temporarily unavailable.' },
        { status: 502 }
      )
    }

    return NextResponse.json(
      {
        accessToken,
        expiresIn: typeof data?.expires_in === 'number' ? data.expires_in : 60,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err: any) {
    console.error('Voice session grant failed:', err?.message || err)
    return NextResponse.json(
      { error: 'Voice advisory is temporarily unavailable.' },
      { status: 502 }
    )
  }
}
