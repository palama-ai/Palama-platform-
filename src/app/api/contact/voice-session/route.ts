import { NextResponse } from 'next/server'
import { checkRateLimit, clientIdentifier } from '@/lib/security'

export const dynamic = 'force-dynamic'

// This endpoint turns the platform's PAID Deepgram key into temporary tokens
// for anonymous visitors. Two hard limits are applied here:
//   1. a short burst limit per client, and
//   2. a global daily budget, so rotating the (spoofable) client header cannot
//      mint unlimited paid grants.
const VOICE_BURST_LIMIT = 4
const VOICE_BURST_WINDOW_MS = 60_000
const VOICE_DAILY_LIMIT = Number(process.env.VOICE_DAILY_GRANT_LIMIT || 400)

type Budget = { day: string; count: number }
const globalBudget = ((globalThis as any).__palamaVoiceBudget ??= { day: '', count: 0 }) as Budget

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

export async function POST(request: Request) {
  const ip = clientIdentifier(request)
  const rl = checkRateLimit(`contact-voice-agent:${ip}`, VOICE_BURST_LIMIT, VOICE_BURST_WINDOW_MS)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Please wait a moment before starting another call.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  const day = today()
  if (globalBudget.day !== day) {
    globalBudget.day = day
    globalBudget.count = 0
  }
  if (globalBudget.count >= VOICE_DAILY_LIMIT) {
    return NextResponse.json(
      { error: 'Voice advisory has reached its daily limit. Please try again tomorrow.' },
      { status: 429 }
    )
  }
  globalBudget.count += 1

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
