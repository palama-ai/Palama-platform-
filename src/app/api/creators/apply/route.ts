import { NextResponse } from 'next/server'
import { createAdminClient } from '@/utils/supabase/server'
import { checkRateLimit, clientIdentifier } from '@/lib/security'

export const dynamic = 'force-dynamic'

const VALID_CATEGORIES = new Set(['tech', 'productivity', 'ugc'])
const VALID_PLATFORMS = new Set([
  'YouTube',
  'TikTok',
  'Instagram Reels',
  'X / Twitter',
  'LinkedIn',
  'GitHub / Newsletter',
  'Other',
])
const VALID_AUDIENCE_SIZES = new Set(['under-5k', '5k-25k', '25k-100k', '100k-plus'])

function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : ''
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

function buildReferralSlug(fullName: string, channelUrl: string): string {
  const fromUrl = (() => {
    try {
      const u = new URL(channelUrl)
      const seg = u.pathname
        .split('/')
        .map((s) => s.replace(/^@/, '').trim())
        .filter(Boolean)
        .pop()
      return seg || ''
    } catch {
      return ''
    }
  })()

  const base = (fromUrl || fullName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28)

  return base || 'creator'
}

export async function POST(request: Request) {
  const ip = clientIdentifier(request)
  const rl = await checkRateLimit(`creator-apply:${ip}`, 10, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many submissions. Please wait a moment and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 })
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 80) : ''
  const email = normalizeEmail(body.email)
  const category = typeof body.category === 'string' ? body.category.trim().toLowerCase() : ''
  const primaryPlatform = typeof body.primaryPlatform === 'string' ? body.primaryPlatform.trim() : ''
  const channelUrl = typeof body.channelUrl === 'string' ? body.channelUrl.trim().slice(0, 300) : ''
  const audienceSize = typeof body.audienceSize === 'string' ? body.audienceSize.trim() : ''
  const contentPlan = typeof body.contentPlan === 'string' ? body.contentPlan.trim().slice(0, 1200) : ''

  if (fullName.length < 2) {
    return NextResponse.json({ error: 'Please enter your full name.' }, { status: 400 })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
  }
  if (!VALID_CATEGORIES.has(category)) {
    return NextResponse.json({ error: 'Please select a valid creator category.' }, { status: 400 })
  }
  if (!VALID_PLATFORMS.has(primaryPlatform)) {
    return NextResponse.json({ error: 'Please select your primary platform.' }, { status: 400 })
  }
  if (!isValidHttpUrl(channelUrl)) {
    return NextResponse.json(
      { error: 'Enter a valid public channel or profile URL starting with https://.' },
      { status: 400 }
    )
  }
  if (!VALID_AUDIENCE_SIZES.has(audienceSize)) {
    return NextResponse.json({ error: 'Please choose your approximate audience size.' }, { status: 400 })
  }
  if (contentPlan.length < 15) {
    return NextResponse.json(
      { error: 'Briefly describe the real workflow you plan to build or film with Palama (at least 15 characters).' },
      { status: 400 }
    )
  }

  const referralSlug = buildReferralSlug(fullName, channelUrl)

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: 'Application storage is not configured in this environment yet.' },
      { status: 503 }
    )
  }

  try {
    const admin = await createAdminClient()
    const nowIso = new Date().toISOString()
    const payload = {
      full_name: fullName,
      email,
      category,
      primary_platform: primaryPlatform,
      channel_url: channelUrl,
      audience_size: audienceSize,
      content_plan: contentPlan,
      referral_slug: referralSlug,
      pilot_cohort: 'global-en',
      collaboration_model: 'pro_affiliate',
      status: 'pending',
      updated_at: nowIso,
    }

    const { data: existing, error: selErr } = await admin
      .from('creator_applications')
      .select('id, referral_slug')
      .ilike('email', email)
      .limit(1)
      .maybeSingle()

    const isMissingTable = (err: { code?: string; message?: string } | null | undefined) =>
      Boolean(
        err &&
          (err.code === '42P01' ||
            err.code === 'PGRST205' ||
            /could not find the table|does not exist|schema cache/i.test(err.message || ''))
      )

    if (!selErr) {
      if (existing?.id) {
        const { data: updated, error: updErr } = await admin
          .from('creator_applications')
          .update({
            full_name: fullName,
            category,
            primary_platform: primaryPlatform,
            channel_url: channelUrl,
            audience_size: audienceSize,
            content_plan: contentPlan,
            updated_at: nowIso,
          })
          .eq('id', existing.id)
          .select('id, referral_slug, status')
          .maybeSingle()

        if (!updErr) {
          return NextResponse.json({
            ok: true,
            id: updated?.id ?? existing.id,
            referralSlug: updated?.referral_slug || existing.referral_slug || referralSlug,
            message: "Application updated. We'll review your channel and send your Palama Pro & referral details shortly.",
          })
        }
        console.error('Creator application update error:', updErr.code, updErr.message)
      } else {
        const { data: inserted, error: insErr } = await admin
          .from('creator_applications')
          .insert(payload)
          .select('id, referral_slug, status')
          .maybeSingle()

        if (!insErr) {
          return NextResponse.json({
            ok: true,
            id: inserted?.id ?? null,
            referralSlug: inserted?.referral_slug || referralSlug,
            message: "Application received. We'll review your channel and send your Palama Pro & referral details shortly.",
          })
        }

        if (insErr.code === '23505') {
          const { data: retried } = await admin
            .from('creator_applications')
            .update({
              full_name: fullName,
              category,
              primary_platform: primaryPlatform,
              channel_url: channelUrl,
              audience_size: audienceSize,
              content_plan: contentPlan,
              updated_at: nowIso,
            })
            .ilike('email', email)
            .select('id, referral_slug, status')
            .maybeSingle()

          return NextResponse.json({
            ok: true,
            id: retried?.id ?? null,
            referralSlug: retried?.referral_slug || referralSlug,
            message: "Application received. We'll review your channel and send your Palama Pro & referral details shortly.",
          })
        }

        console.error('Creator application insert error:', insErr.code, insErr.message)
      }
    } else if (isMissingTable(selErr)) {
      const { error: wlErr } = await admin
        .from('waitlist')
        .insert({ email, platform: `creator:${category}` })

      if (!wlErr || wlErr.code === '23505') {
        return NextResponse.json({
          ok: true,
          referralSlug,
          persisted: 'waitlist',
          message: "Application received. Our team will reach out with your Pro setup & referral link.",
        })
      }
      console.error('Creator application waitlist fallback error:', wlErr.code, wlErr.message)
    } else {
      console.error('Creator application select error:', selErr.code, selErr.message)
    }

    return NextResponse.json(
      { error: 'Could not save your application right now. Please try again shortly.' },
      { status: 500 }
    )
  } catch (err) {
    console.error('Creator application unexpected error:', err)
    return NextResponse.json(
      { error: 'Application service temporarily unavailable.' },
      { status: 503 }
    )
  }
}
