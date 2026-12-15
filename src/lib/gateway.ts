import { safetyCheck, safetyMode } from './safety'
import { after, NextResponse } from 'next/server'
import { headers as nextHeaders } from 'next/headers'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'
import { validateApiKey, logApiUsage } from '@/lib/api-keys'
import { recordTokenUsage, extractGatewayUsage, isRealUser, type ExtractedUsage } from '@/lib/token-usage'
import {
  reserveBudget,
  settleBudget,
  estimateRequestCost,
  costFromUsage,
  getModelPrices,
  newBudgetRequestId,
  normalizeBudgetApp,
  MAX_COMPLETION_TOKENS,
  imageCostUSD,
  type BudgetApp,
  type ModelPrice,
} from '@/lib/budget'
import { checkRateLimit, verifyInternalKey } from '@/lib/security'
import { assertApprovedAccess } from '@/lib/waitlist'
import { BodyTooLargeError, MODEL_RESPONSE_LIMIT, readBoundedBody, readBoundedBytes } from '@/lib/bounded-body'

export type GatewayCaller =
  | { kind: 'session'; userId: string; verifiedUser?: User }
  | { kind: 'api-key'; userId: string }
  | { kind: 'engine'; ownerId: string; verifiedUser?: User }
  | null;

/**
 * Resolve who is calling a gateway-proxy route:
 * 1. Supabase session (platform users),
 * 2. sk-palama-... API key (developers / desktop API-key mode),
 * 3. INTERNAL_API_KEY + X-Palama-Owner + X-Palama-User-Token (desktop engine
 *    forwarding a task owner, with proof that the caller owns that identity).
 */
export async function resolveGatewayCaller(request: Request): Promise<GatewayCaller> {
  const supabase = await createClient().catch(() => null)
  if (supabase) {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) return { kind: 'session', userId: user.id, verifiedUser: user }
    } catch {}
  }

  const bearer = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim()
  if (bearer) {
    if (verifyInternalKey(bearer)) {
      // The internal key SHIPS INSIDE the desktop app, so it proves nothing
      // about WHICH user is calling. A bare `X-Palama-Owner` header let anyone
      // who extracted the key act as any account (and burn their quota).
      // Require the caller to also prove that identity: a bearer credential for
      // the very same user must accompany the header.
      const owner = (request.headers.get('x-palama-owner') || '').trim().slice(0, 128)
      if (!owner) return null
      const rawOwner = owner.startsWith('sb:') ? owner.slice(3) : ''
      if (!rawOwner) return null
      const userToken = (request.headers.get('x-palama-user-token') || '').trim()
      if (!userToken) return null
      let verifiedUser: User | null = null
      try {
        const { data } = await (supabase ?? await createClient()).auth.getUser(userToken)
        verifiedUser = data?.user ?? null
      } catch {}
      if (verifiedUser) {
        return verifiedUser.id === rawOwner ? { kind: 'engine', ownerId: owner, verifiedUser } : null
      }
      const keyOwner = await validateApiKey(userToken)
      return keyOwner?.userId === rawOwner ? { kind: 'engine', ownerId: owner } : null
    }
    const owner = await validateApiKey(bearer)
    if (owner) return { kind: 'api-key', userId: owner.userId }

    // Allow authenticated Desktop / API callers to forward their Supabase JWT directly
    if (bearer.split('.').length === 3 && supabase) {
      try {
        const { data: { user } } = await supabase.auth.getUser(bearer)
        if (user) return { kind: 'session', userId: user.id, verifiedUser: user }
      } catch {}
    }
    return null
  }
  return null
}

function gatewayConfig() {
  const base = (process.env.PALAMA_GATEWAY_URL || '').replace(/\/+$/, '')
  const key = (process.env.PALAMA_GATEWAY_API_KEY || '').trim()
  return { base, key }
}

/**
 * Verified owner id for a caller, or null when anonymous.
 * Engine (desktop) callers MUST present an `sb:<uid>` owner (a validated
 * Supabase login) — raw/internal callers without login are rejected so that
 * anonymous users can never consume quota or mint fresh identities.
 * Session and api-key callers are inherently authenticated.
 */
export function resolveOwnerId(caller: Exclude<GatewayCaller, null>): string | null {
  if (caller.kind === 'engine') {
    return caller.ownerId.startsWith('sb:')
      ? caller.ownerId.replace(/^sb:/, '') // console reads rows by raw uid
      : null
  }
  return caller.userId
}

/**
 * Which product made the call, telemetry only (never part of budget math).
 * Restricted to the two desktop products; anything else defaults to cowork.
 */
async function resolveBudgetApp(override?: BudgetApp): Promise<BudgetApp> {
  if (override) return override
  try {
    const h = await nextHeaders()
    return normalizeBudgetApp(h.get('x-palama-app'))
  } catch {
    return 'palama-cowork'
  }
}

function usedPercentLabel(spentUSD: number, budgetUSD: number): number {
  const budget = Number(budgetUSD) > 0 ? Number(budgetUSD) : 0.000001
  return Math.min(100, Math.round((Number(spentUSD || 0) / budget) * 100))
}

function countImageOutputs(text: string, requireBase64: boolean): number {
  try {
    const result = JSON.parse(text)
    if (result?.error || !Array.isArray(result?.data)) return 0
    return result.data.filter((item: { b64_json?: string; url?: string }) =>
      (typeof item?.b64_json === 'string' && item.b64_json.trim()) ||
      (!requireBase64 && typeof item?.url === 'string' && item.url.trim())
    ).length
  } catch {
    return 0
  }
}

/**
 * Forward a request to the upstream model gateway with the server-side key.
 * Returns a passthrough Response (status + body preserved).
 *
 * Cost gate: the weekly USD budget is reserved in Postgres BEFORE the provider
 * call and settled with the actual cost after it, so concurrent requests can
 * never both spend the same balance.
 */
export async function forwardToGateway(
  path: string,
  init: {
    method?: string;
    body?: string;
    caller: Exclude<GatewayCaller, null>;
    app?: BudgetApp;
    mediaReservationUSD?: number;
    videoFrames?: (clip: Buffer) => Promise<string[]>;
  }
): Promise<Response> {
  const startedAt = performance.now()
  const ownerId = resolveOwnerId(init.caller)
  if (!ownerId) {
    return NextResponse.json(
      { error: 'Login required: please sign in to use Palama models.' },
      { status: 401 }
    )
  }
  const verifiedUser = 'verifiedUser' in init.caller ? init.caller.verifiedUser : undefined
  // A Supabase-verified identity already proves the owner exists. Engine
  // callers authenticated with an API key still need the separate lookup.
  if (init.caller.kind === 'engine' && !verifiedUser) {
    try {
      const real = await isRealUser(ownerId)
      if (real !== true) {
        return NextResponse.json(
          { error: 'Login required: account could not be verified. If you just signed in, ask the admin to run TOKEN_USAGE_SQL.sql (user_exists) on Supabase and to match INTERNAL_API_KEY with the desktop app.' },
          { status: 401 }
        )
      }
    } catch {
      return NextResponse.json(
        { error: 'Login required: account could not be verified. If you just signed in, ask the admin to run TOKEN_USAGE_SQL.sql (user_exists) on Supabase and to match INTERNAL_API_KEY with the desktop app.' },
        { status: 401 }
      )
    }
  }
  const access = await assertApprovedAccess(ownerId, verifiedUser)
  if (!access.allowed) {
    return NextResponse.json(
      { error: access.message, code: access.code },
      { status: access.httpStatus }
    )
  }
  let loggedModel = ''
  let parsedBody: unknown = null
  try {
    parsedBody = init.body ? JSON.parse(init.body) : null
    if (parsedBody && typeof parsedBody === 'object') {
      const m = (parsedBody as Record<string, unknown>).model
      if (typeof m === 'string') loggedModel = m.slice(0, 120)
    }
  } catch {}
  const rl = await checkRateLimit(`gw:${ownerId}`, 120, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a moment and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }
  // Cap max_tokens for chat completions so the reservation is honest: otherwise
  // a model could generate far more tokens than we reserved.
  if (path === '/chat/completions' && parsedBody && typeof parsedBody === 'object') {
    const bodyObj = parsedBody as Record<string, unknown>
    if (typeof bodyObj.max_tokens !== 'number' || !Number.isFinite(bodyObj.max_tokens)) {
      bodyObj.max_tokens = MAX_COMPLETION_TOKENS
      init.body = JSON.stringify(bodyObj)
    }
  }
  const isImage = path === '/images/generations'
  const directRecraft = isImage && loggedModel === 'recraft/recraft-v4.1-flash'
    && !!process.env.OPENROUTER_API_KEY?.trim()
  const { base, key } = directRecraft
    ? { base: 'https://openrouter.ai/api/v1', key: process.env.OPENROUTER_API_KEY!.trim() }
    : gatewayConfig()
  if (!base || !key) {
    return NextResponse.json({ error: 'Model gateway is not configured on the platform.' }, { status: 503 })
  }
  const imageCount = isImage ? (parsedBody as { n?: unknown } | null)?.n : undefined
  const requested = imageCount === undefined ? 1 : imageCount
  if (typeof requested !== 'number' || !Number.isSafeInteger(requested) || requested < 1) {
    return NextResponse.json({ error: 'n must be a positive integer' }, { status: 400 })
  }
  if (directRecraft) {
    const payload = parsedBody as Record<string, unknown>
    if (typeof payload.prompt !== 'string' || !payload.prompt.trim()) {
      return NextResponse.json({ error: 'Image prompt required' }, { status: 400 })
    }
    // Never forward arbitrary provider options with the server credential.
    init.body = JSON.stringify({
      model: loggedModel, prompt: payload.prompt, n: requested,
      aspect_ratio: payload.aspect_ratio, response_format: 'b64_json',
    })
  }
  // Only the configured Palama service may receive the additional trust credential.
  const enforce = safetyMode() === 'enforce'
  if (!directRecraft && enforce && !base.startsWith('https://')) {
    return NextResponse.json({error:'Secure gateway required'}, {status:503})
  }
  const frames = init.videoFrames
  const upscale = path === '/videos/upscale'
  const poll = path.startsWith('/videos/upscale?') && init.method === 'GET'
  const download = poll && path.endsWith('&download=1')
  const video = (parsedBody as { video?: unknown } | null)?.video
  const sample = upscale && frames && typeof video === 'string' && video.startsWith('data:video/mp4;base64,')
    ? () => frames(Buffer.from(video.slice('data:video/mp4;base64,'.length), 'base64')) : undefined
  const denied = await safetyCheck(ownerId, path, parsedBody, undefined, sample)
  if (denied) return denied
  const safetyKey = enforce
    ? process.env.PALAMA_SAFETY_SERVICE_KEY?.trim() : undefined
  after(() => logApiUsage(ownerId, `gateway:${path}`, loggedModel))

  // ── Weekly cost budget (server-side, tamper-proof) ──
  // Reserve BEFORE the upstream call: Postgres locks the account's weekly row,
  // so two concurrent tasks cannot both spend the same remaining balance.
  let budgetRequestId: string | null = null
  let reservedUSD = 0
  const [app, prices] = await Promise.all([
    resolveBudgetApp(init.app),
    init.method === 'GET' || init.mediaReservationUSD || isImage
      ? null : getModelPrices().catch((): Map<string, ModelPrice> | null => null),
  ])
  if (init.method !== 'GET') {
    budgetRequestId = newBudgetRequestId()
    // Image generation is billed at a fixed estimate per image, not text tokens.
    reservedUSD = isImage
      ? imageCostUSD(loggedModel, requested)
      : init.mediaReservationUSD ?? estimateRequestCost(loggedModel, init.body || '', prices ?? undefined)
    const reservation = await reserveBudget(ownerId, reservedUSD, budgetRequestId, loggedModel, app)
    if (!reservation.allowed) {
      const quota = reservation.quota
      const spent = quota.used_cost_usd + quota.reserved_cost_usd
      const spentPercent = usedPercentLabel(spent, quota.weekly_budget_usd)
      // Usage is communicated as a percentage — never as a dollar balance.
      const message = quota.unknown
        ? 'Weekly budget could not be verified right now. Reconnect and try again.'
        : spent >= quota.weekly_budget_usd
          ? `You have used ${spentPercent}% of your weekly allowance. It resets ${quota.resets_at}.`
          : `This request would exceed your weekly allowance (${spentPercent}% already used). It resets ${quota.resets_at}.`
      const retryAfter = Math.max(
        0,
        Math.ceil((Date.parse(quota.resets_at) - Date.now()) / 1000)
      )
      return NextResponse.json(
        { error: message, code: 'budget_exceeded', quota },
        { status: 429, headers: { 'Retry-After': String(retryAfter) } }
      )
    }
  }

  const providerStartedAt = performance.now()
  let upstream: Response
  try {
    upstream = await fetch(`${base}${directRecraft ? '/images' : path}`, {
      method: init.method || 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`,
        ...(!directRecraft && safetyKey ? { 'x-palama-safety-key': safetyKey } : {}),
        ...(path.startsWith('/videos/upscale') ? { 'x-palama-owner': ownerId } : {}) },
      body: init.body,
      redirect: 'manual',
      signal: AbortSignal.timeout(120_000),
    })
  } catch {
    // No image output reached the gateway. Release its reservation.
    if (budgetRequestId) {
      await settleBudget(budgetRequestId, isImage ? 0 : reservedUSD, 0, 0, loggedModel, app).catch(() => {})
    }
    return NextResponse.json(
      { error: 'The model gateway did not respond. Please try again.' },
      { status: 502 }
    )
  }
  if ([301, 302, 303, 307, 308].includes(upstream.status)) {
    void upstream.body?.cancel().catch(() => {})
    if (budgetRequestId) {
      await settleBudget(budgetRequestId, isImage ? 0 : reservedUSD, 0, 0, loggedModel, app).catch(() => {})
    }
    return NextResponse.json({ error: {
      code: 'upstream_api_redirect',
      message: 'The upstream gateway redirected the request. Check the configured API base URL.',
    } }, { status: 502 })
  }
  if (download && upstream.ok) {
    if (!frames || upstream.status !== 200 || upstream.headers.get('content-type') !== 'video/mp4') {
      await upstream.body?.cancel()
      return NextResponse.json({ error: 'Invalid video response.' }, { status: 502 })
    }
    try {
      const bytes = await readBoundedBytes(upstream, 32 * 1024 * 1024)
      const clip = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length)
      const blocked = await safetyCheck(ownerId, '/videos/upscale', null, 'video', () => frames(clip))
      if (blocked) return blocked
      return new Response(new ReadableStream({
        start(controller) { controller.enqueue(bytes); controller.close() },
      }), { headers: { 'Content-Type': 'video/mp4', 'Cache-Control': 'private, no-store' } })
    } catch {
      return NextResponse.json({ error: 'Could not read the complete video.' }, { status: 502 })
    }
  }
  let text = ''
  try {
    text = await readBoundedBody(upstream, MODEL_RESPONSE_LIMIT)
  } catch (error) {
    if (budgetRequestId) {
      await settleBudget(budgetRequestId, isImage ? 0 : reservedUSD, 0, 0, loggedModel, app).catch(() => {})
    }
    return NextResponse.json(
      { error: error instanceof BodyTooLargeError
        ? 'The model gateway response exceeded the size limit. Request a smaller output.'
        : 'The model gateway returned an unreadable response. Please try again.' },
      { status: 502 }
    )
  }
  const providerFinishedAt = performance.now()
  const contentType = upstream.headers.get('content-type') || 'application/json'
  if (!upstream.ok && enforce) {
    if (budgetRequestId) await settleBudget(budgetRequestId, 0, 0, 0, loggedModel, app)
    if (!directRecraft && upstream.status === 403) {
      const error = (() => { try { return JSON.parse(text)?.error } catch { return null } })()
      if (error?.code === 'platform_required') {
        console.warn('[safety] Gateway rejected the platform credential. Check the deployment mode and shared key.')
        return NextResponse.json({ error: { code: 'safety_gateway_unavailable',
          message: 'Could not verify this request. Please try again later.' } }, { status: 503 })
      }
    }
    // Upstream error bodies can echo untrusted prompts or provide unreviewed output.
    return NextResponse.json({ error: { code: 'provider_error', message: 'The model could not complete this request.' } },
      { status: upstream.status >= 400 ? upstream.status : 502 })
  }
  if (isImage && !upstream.ok) {
    if (budgetRequestId) await settleBudget(budgetRequestId, 0, 0, 0, loggedModel, app)
    const code = upstream.status === 404 ? 'image_endpoint_missing'
      : [401, 402, 403].includes(upstream.status) ? 'image_provider_account'
      : upstream.status === 429 ? 'image_provider_busy'
      : [400, 422].includes(upstream.status) ? 'image_request_rejected' : 'image_provider_error'
    return NextResponse.json({ error: { code, message: 'Image provider request failed.' } }, { status: 502 })
  }
  if (/^\s*</.test(text)) {
    if (budgetRequestId) {
      await settleBudget(budgetRequestId, upstream.ok && !isImage ? reservedUSD : 0, 0, 0, loggedModel, app).catch(() => {})
    }
    return NextResponse.json({ error: {
      code: 'upstream_non_api_response',
      message: 'The upstream gateway returned a web page. Check the configured API base URL.',
    } }, { status: 502 })
  }
  // ── Settle with the actual cost, then record tokens as telemetry ──
  if (upstream.ok && (upscale || poll)) {
    // Only fixed metadata crosses this boundary. Never expose an unchecked
    // provider URL. The authenticated download above reviews the actual bytes.
    try {
      const result = JSON.parse(text)
      if (upscale) {
        if (typeof result.video_id !== 'string' || !/^[a-zA-Z0-9_-]{1,160}$/.test(result.video_id))
          throw Error('Invalid video job')
        text = JSON.stringify({ video_id: result.video_id })
      } else {
        const status = ['pending','queued','in_progress','processing','completed'].includes(result.status)
          ? result.status : 'failed'
        return NextResponse.json({ status, progress: Number(result.progress) || 0,
          url: status === 'completed' ? '/api' + path + '&download=1' : undefined },
          { headers: { 'Cache-Control': 'private, no-store' } })
      }
    } catch {
      if (budgetRequestId) await settleBudget(budgetRequestId, 0, 0, 0, loggedModel, app)
      return NextResponse.json({ error: 'Invalid video job.' }, { status: 502 })
    }
  } else if (upstream.ok && init.method !== 'GET') {
    const blocked = await safetyCheck(ownerId, path, parsedBody, text)
    if (blocked) {
      if (budgetRequestId) await settleBudget(budgetRequestId, 0, 0, 0, loggedModel, app)
      return blocked
    }
  }
  let usage: ExtractedUsage | null = null
  if (upstream.ok && isImage && budgetRequestId) {
    const requireBase64 = directRecraft || (parsedBody as { response_format?: string } | null)?.response_format === 'b64_json'
    const delivered = Math.min(requested, countImageOutputs(text, requireBase64))
    const amount = imageCostUSD(loggedModel, delivered)
    // A repeated settlement with the same ID is idempotent in Postgres.
    for (let attempt = 0; attempt < 2; attempt++) {
      const settled = await settleBudget(budgetRequestId, amount, 0, 0, loggedModel, app)
      if (settled.ok || settled.status === 'already_settled') break
      if (attempt === 1) console.error('Image budget settlement failed', budgetRequestId, settled.status)
    }
    if (!delivered) {
      return NextResponse.json({ error: { code: 'image_empty', message: 'No image output was returned.' } }, { status: 502 })
    }
  } else if (upstream.ok && init.mediaReservationUSD) {
    // Media has per-output pricing. Never treat a video data URL as text tokens.
    if (budgetRequestId) await settleBudget(budgetRequestId, reservedUSD, 0, 0, loggedModel, app).catch(() => {})
  } else if (upstream.ok && init.method !== 'GET') {
    try {
      usage = extractGatewayUsage(text, contentType, init.body || '')
    } catch {}
    const hasUsage = !!usage && (usage.prompt > 0 || usage.completion > 0)
    const actual = hasUsage
      ? costFromUsage(loggedModel, usage!.prompt, usage!.completion, prices ?? undefined)
      : reservedUSD
    if (budgetRequestId) {
      await settleBudget(
        budgetRequestId,
        actual,
        usage?.prompt || 0,
        usage?.completion || 0,
        loggedModel,
        app
      ).catch(() => {})
    }
    if (usage && hasUsage) {
      const tokenUsage = { model: loggedModel, ...usage }
      after(() => recordTokenUsage(ownerId, tokenUsage))
    }
  } else if (budgetRequestId) {
    // Rejected by the provider: nothing was charged upstream, release the hold.
    await settleBudget(budgetRequestId, 0, 0, 0, loggedModel, app).catch(() => {})
  }
  if (!upstream.ok && path === '/chat/completions') {
    let providerMessage: unknown
    try {
      const { error } = JSON.parse(text)
      providerMessage = typeof error === 'string' ? error : error?.message
    } catch {}
    if (typeof providerMessage === 'string' && /upstream returned a non-json body/i.test(providerMessage)) {
      return NextResponse.json({ error: {
        code: 'provider_account_non_json',
        message: 'The provider account returned a non-JSON response. Check its API base URL in the upstream gateway.',
      } }, { status: 502 })
    }
    if (typeof providerMessage === 'string' && /no endpoints found for\b/i.test(providerMessage)) {
      return NextResponse.json({
        error: {
          code: 'model_not_available',
          message: 'The selected model has no provider endpoint available to Palama. Choose another model.',
        },
      }, { status: 404 })
    }
  }
  return new NextResponse(text, {
    status: upstream.status,
    headers: {
      'Content-Type': contentType,
      'Server-Timing': [
        `gateway_prepare;dur=${Math.round(providerStartedAt - startedAt)}`,
        `provider;dur=${Math.round(providerFinishedAt - providerStartedAt)}`,
        `gateway_finish;dur=${Math.round(performance.now() - providerFinishedAt)}`,
      ].join(', '),
    },
  })
}
