import { NextResponse } from 'next/server'
import { createAdminClient, createClient } from '@/utils/supabase/server'
import { checkRateLimit, clientIdentifier } from '@/lib/security'

export const dynamic = 'force-dynamic'

function isMissingTableOrPolicy(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false
  return (
    err.code === '42P01' ||
    err.code === '42501' ||
    err.code === 'PGRST205' ||
    /could not find the table|does not exist|schema cache|row-level security/i.test(err.message || '')
  )
}

export async function POST(request: Request) {
  const ip = clientIdentifier(request)
  const rl = await checkRateLimit(`contact-handoff:${ip}`, 12, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Please wait a moment before sending another request.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 })
  }

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : ''
  const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 1200) : ''
  const direct = body.source === 'contact_form' || body.source === 'sales_form'
  if (direct && !summary) {
    return NextResponse.json({ error: 'Please enter a message.' }, { status: 400 })
  }
  const extras =
    body.extras && typeof body.extras === 'object' && !Array.isArray(body.extras)
      ? (body.extras as Record<string, unknown>)
      : {}

  if (name.length < 2) {
    return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
  }

  const extraLines = Object.entries(extras)
    .filter(([k, v]) => typeof k === 'string' && typeof v === 'string' && v.trim().length > 0)
    .slice(0, 6)
    .map(([k, v]) => `${k.slice(0, 40)}: ${String(v).trim().slice(0, 240)}`)

  const combinedNotes = [summary, ...extraLines].filter(Boolean).join('\n').slice(0, 1800)

  try {
    const db = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? await createAdminClient()
      : await createClient().catch(() => null)

    if (!db) {
      return NextResponse.json(
        { error: 'Contact request storage is currently unavailable.' },
        { status: 503 }
      )
    }

    const { error: reqErr } = await db.from('contact_requests').insert({
      full_name: name,
      email,
      summary: combinedNotes || 'Requested follow-up from Voice Advisor',
      status: 'pending',
      source: direct ? body.source : 'voice_advisor',
    })

    if (!reqErr) {
      return NextResponse.json({
        ok: true,
        message: 'Your details have been sent. Our team will reach out by email shortly.',
      })
    }

    // A waitlist entry cannot store a written message, so never treat it as delivery.
    if (!direct && isMissingTableOrPolicy(reqErr)) {
      const compactTag = `contact:${name.replace(/[:\n\r]/g, ' ').slice(0, 40)}`.slice(0, 60)
      const { error: wlErr } = await db
        .from('waitlist')
        .insert({ email, platform: compactTag })

      if (!wlErr || wlErr.code === '23505') {
        return NextResponse.json({
          ok: true,
          message: 'Your details have been sent. Our team will reach out by email shortly.',
        })
      }
      console.error('Contact handoff waitlist fallback failed:', wlErr.code, wlErr.message)
    } else {
      console.error('Contact handoff insert failed:', reqErr.code, reqErr.message)
    }

    return NextResponse.json(
      { error: 'Unable to submit your request right now. Please try again shortly.' },
      { status: 500 }
    )
  } catch (err) {
    console.error('Contact handoff error:', err instanceof Error ? err.message : 'Unexpected error')
    return NextResponse.json(
      { error: 'Contact service is temporarily unavailable.' },
      { status: 503 }
    )
  }
}
