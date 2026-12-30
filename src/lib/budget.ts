import { randomUUID } from 'node:crypto'

/**
 * Server-only weekly cost budget.
 *
 * Every authoritative value lives in Postgres (see WEEKLY_BUDGET_SQL.sql and
 * PALAMA_BILLING_SQL.sql). Nothing in this file reads budget/usage from
 * desktop-local or client-readable config: `MODEL_PRICING_JSON` is a server
 * env var, and all state moves through service-role RPCs. Token counts are
 * telemetry only; enforcement is monetary.
 *
 * The weekly allowance itself is PLAN-DEPENDENT: reserve_budget() resolves it
 * from plan_catalog (Access 1×, Flow 6×, Prime 18×). `weekly_budget_usd` from
 * the RPC is authoritative; this file never hardcodes the number.
 */

export const WEEKLY_BUDGET_USD = 0.5
export const BUDGET_CURRENCY = 'USD'
/** Never reserve zero, otherwise concurrent requests could bypass the gate. */
export const MIN_RESERVATION_USD = 0.0001
export const BUDGET_APPS = ['palama-cowork', 'palama-browser'] as const
export type BudgetApp = (typeof BUDGET_APPS)[number]

export type BudgetPlan = {
  key: string
  name: string
  is_paid: boolean
  status: string
  auto_renew: boolean | null
  cancel_at_period_end: boolean
  current_period_end: string | null
}

export type BudgetStatus = {
  quota_type: 'cost'
  currency: 'USD'
  weekly_budget_usd: number
  used_cost_usd: number
  reserved_cost_usd: number
  remaining_cost_usd: number
  used_percent: number
  remaining_percent: number
  is_exceeded: boolean
  unknown: boolean
  week_start: string
  resets_at: string
  used_tokens: number
  total_quota: number
  remaining_tokens: null
  /** Resolved plan (from plan_catalog). null when the status is unverifiable. */
  plan: BudgetPlan | null
}

export type ModelPrice = { prompt: number; completion: number; cachedPrompt?: number }
export type ReserveResult = { allowed: boolean; status: string; quota: BudgetStatus }
export type SettleResult = { ok: boolean; status: string; charged_usd?: number }

const PRICE_CACHE_TTL_MS = 30 * 60 * 1000
const PRICE_FAIL_TTL_MS = 10 * 60 * 1000
const PRICE_FETCH_TIMEOUT_MS = 3000
// Sanity ceiling for monetary math (numeric(12,6) holds ~999999.999999).
// Estimates are NOT clamped to the weekly budget: a request that would cost
// more than the remaining balance must be rejected by reserve_budget(), not
// silently reserved at the full budget and then overspent upstream.
const MAX_MONEY_USD = 999_999
const DEFAULT_COMPLETION_TOKENS = 2048
const MIN_COMPLETION_TOKENS = 256
export const MAX_COMPLETION_TOKENS = 1_000_000
/** Image generation is billed at a fixed estimate per image. */
export const IMAGE_GEN_COST_USD = 0.04
export function imageCostUSD(model: string, count: number): number {
  const unit = model === 'recraft/recraft-v4.1-flash' ? 0.007 : IMAGE_GEN_COST_USD
  return clampUSD(unit * count, 0, MAX_MONEY_USD)
}
const OPENROUTER_MODELS_URL = 'https://openrouter.ai/api/v1/models'

// USD per token. Deliberately conservative: an unknown model must never be free.
const FALLBACK_PRICE: ModelPrice = { prompt: 0.00001, completion: 0.00003 }
const BUILTIN_PRICES: Record<string, ModelPrice> = {
  'claude-opus-4': { prompt: 0.000015, completion: 0.000075 },
  'claude-sonnet-4': { prompt: 0.000003, completion: 0.000015 },
  'claude-3-7-sonnet': { prompt: 0.000003, completion: 0.000015 },
  'claude-3-5-sonnet': { prompt: 0.000003, completion: 0.000015 },
  'claude-3-5-haiku': { prompt: 0.0000008, completion: 0.000004 },
  'claude-haiku-4-5': { prompt: 0.000001, completion: 0.000005 },
  'gpt-4o': { prompt: 0.0000025, completion: 0.00001 },
  'gpt-4-1': { prompt: 0.000002, completion: 0.000008 },
  'gpt-4o-mini': { prompt: 0.00000015, completion: 0.0000006 },
  'gemini-2-5-pro': { prompt: 0.00000125, completion: 0.00001 },
  'gemini-2-5-flash': { prompt: 0.0000003, completion: 0.0000025 },
  'gemini-2-0-flash': { prompt: 0.0000001, completion: 0.0000004 },
  'llama-3-3-70b': { prompt: 0.0000006, completion: 0.0000006 },
  'llama-3-1-8b': { prompt: 0.0000001, completion: 0.0000002 },
}

let priceCache: { at: number; prices: Map<string, ModelPrice> } | null = null
let priceInFlight: Promise<Map<string, ModelPrice>> | null = null

function canonicalModel(model: string): string {
  return String(model || '')
    .trim()
    .toLowerCase()
    .replace(/[:._\s]+/g, '-')
    .replace(/-+/g, '-')
}

function validPrice(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

/** UTC Monday 00:00 for the week containing `now`. */
export function weekStartUTC(now = new Date()): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const sinceMonday = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - sinceMonday)
  return d
}

export function nextResetUTC(now = new Date()): Date {
  return new Date(weekStartUTC(now).getTime() + 7 * 24 * 3600 * 1000)
}

/** Finite, non-negative, six-decimal USD amount clamped to [min, max]. */
export function clampUSD(value: number, min = 0, max = MAX_MONEY_USD): number {
  const num = Number(value)
  if (Number.isNaN(num)) return min
  if (num === Infinity) return max
  if (num === -Infinity) return min
  const bounded = Math.min(Math.max(num, min), max)
  return Math.round(bounded * 1_000_000) / 1_000_000
}

function basePrices(): Map<string, ModelPrice> {
  const map = new Map<string, ModelPrice>()
  for (const [name, price] of Object.entries(BUILTIN_PRICES)) {
    map.set(canonicalModel(name), { ...price })
  }
  return map
}

/** Server-only override: MODEL_PRICING_JSON = {"model/id":{"prompt":1e-6,"completion":5e-6}}. */
function applyEnvPrices(map: Map<string, ModelPrice>): void {
  const raw = process.env.MODEL_PRICING_JSON
  if (!raw) return
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
    for (const [name, entry] of Object.entries(parsed as Record<string, unknown>)) {
      let prompt: unknown
      let completion: unknown
      if (Array.isArray(entry)) {
        ;[prompt, completion] = entry
      } else if (entry && typeof entry === 'object') {
        prompt = (entry as Record<string, unknown>).prompt
        completion = (entry as Record<string, unknown>).completion
      }
      const p = Number(prompt)
      const c = Number(completion)
      if (Number.isFinite(p) && p >= 0 && Number.isFinite(c) && c >= 0) {
        map.set(canonicalModel(name), { prompt: p, completion: c })
      }
    }
  } catch {
    // A malformed override must not turn into free pricing.
  }
}

async function fetchOpenRouterPrices(): Promise<Map<string, ModelPrice> | null> {
  try {
    const response = await fetch(OPENROUTER_MODELS_URL, {
      signal: AbortSignal.timeout(PRICE_FETCH_TIMEOUT_MS),
      cache: 'no-store',
    })
    if (!response.ok) return null
    const payload: unknown = await response.json()
    const rows = (payload as { data?: unknown })?.data
    if (!Array.isArray(rows)) return null
    const map = new Map<string, ModelPrice>()
    for (const row of rows) {
      const id = (row as { id?: unknown })?.id
      if (typeof id !== 'string' || !id.trim()) continue
      const pricing = (row as { pricing?: Record<string, unknown> })?.pricing
      const p = Number(pricing?.prompt)
      const c = Number(pricing?.completion)
      if (!Number.isFinite(p) || p < 0 || !Number.isFinite(c) || c < 0) continue
      map.set(canonicalModel(id), { prompt: p, completion: c })
    }
    return map.size > 0 ? map : null
  } catch {
    return null
  }
}

/** Public OpenRouter price list, cached in module memory, with local fallbacks. Never throws. */
export async function getModelPrices(): Promise<Map<string, ModelPrice>> {
  if (priceCache && Date.now() - priceCache.at < PRICE_CACHE_TTL_MS) return priceCache.prices
  if (priceInFlight) return priceInFlight
  priceInFlight = (async () => {
    const map = basePrices()
    applyEnvPrices(map)
    const remote = await fetchOpenRouterPrices()
    if (remote) {
      for (const [name, price] of remote) map.set(name, price)
    }
    applyEnvPrices(map) // explicit server override wins over the public list
    priceCache = {
      at: remote ? Date.now() : Date.now() - (PRICE_CACHE_TTL_MS - PRICE_FAIL_TTL_MS),
      prices: map,
    }
    return map
  })()
  try {
    return await priceInFlight
  } finally {
    priceInFlight = null
  }
}

/** Synchronous snapshot for pure cost helpers; env override always wins. */
function currentPrices(): Map<string, ModelPrice> {
  const map = basePrices()
  if (priceCache) for (const [name, price] of priceCache.prices) map.set(name, price)
  applyEnvPrices(map)
  return map
}

/** Source label for the current fallback pricing snapshot (provider cost is handled separately). */
export function getModelPriceBasis(model: string): 'openrouter_catalog' | 'environment_override' | 'fallback_estimate' {
  const key = canonicalModel(model)
  try {
    const raw = process.env.MODEL_PRICING_JSON
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>
      if (Object.keys(parsed).some((name) => canonicalModel(name) === key)) return 'environment_override'
    }
  } catch {}
  if (priceCache?.prices.has(key) && !Object.keys(BUILTIN_PRICES).some((name) => canonicalModel(name) === key)) {
    return 'openrouter_catalog'
  }
  return 'fallback_estimate'
}

function priceForModel(model: string, prices: Map<string, ModelPrice>): ModelPrice {
  const wanted = canonicalModel(model)
  if (!wanted) return { ...FALLBACK_PRICE }
  const direct = prices.get(wanted)
  if (direct && validPrice(direct.prompt) && validPrice(direct.completion)) return direct

  const short = wanted.slice(wanted.lastIndexOf('/') + 1)
  const stripped = short.replace(/-\d{6,8}$/, '').replace(/-latest$/, '')
  for (const key of [short, stripped]) {
    const found = prices.get(key)
    if (found && validPrice(found.prompt) && validPrice(found.completion)) return found
  }

  // Longest known model family contained in the requested id, e.g.
  // "openai/gpt-4o-mini-2024-07-18" → "gpt-4o-mini".
  let best: ModelPrice | null = null
  let bestLength = 0
  for (const [key, value] of prices) {
    if (key.length > bestLength && key.length >= 6 && wanted.includes(key)) {
      best = value
      bestLength = key.length
    }
  }
  return best && validPrice(best.prompt) && validPrice(best.completion)
    ? best
    : { ...FALLBACK_PRICE }
}

type JsonRecord = Record<string, unknown>

function parseBodyObject(body: unknown): JsonRecord | null {
  let value: unknown = body
  if (typeof body === 'string') {
    try {
      value = JSON.parse(body)
    } catch {
      return null
    }
  }
  return value && typeof value === 'object' ? (value as JsonRecord) : null
}

function requestChars(body: unknown): number {
  const data = parseBodyObject(body)
  if (!data) return 0

  let chars = 0
  const rawMessages = Array.isArray(data.messages) ? data.messages : []
  for (const raw of rawMessages) {
    if (!raw || typeof raw !== 'object') continue
    const message = raw as JsonRecord
    const content = message.content
    if (typeof content === 'string') {
      chars += content.length
    } else if (Array.isArray(content)) {
      for (const rawPart of content) {
        if (!rawPart || typeof rawPart !== 'object') continue
        const part = rawPart as JsonRecord
        if (typeof part.text === 'string') chars += part.text.length
        else if (part.image_url || part.type === 'image_url') chars += 1024
      }
    }
    if (typeof message.role === 'string') chars += message.role.length + 4
  }
  let hasKnownField = rawMessages.length > 0
  for (const key of ['system', 'prompt', 'input', 'instructions']) {
    const value = data[key]
    if (typeof value === 'string') {
      chars += value.length
      hasKnownField = true
    }
  }
  if (!hasKnownField) {
    // Non-chat bodies with no recognised prompt field still cost money.
    // Only then fall back to the serialized request, so base64 image payloads
    // never inflate the reservation into a false "budget exceeded".
    try {
      chars += Math.min(JSON.stringify(data).length, 400_000)
    } catch {}
  }
  return chars
}

function completionTokensFrom(body: unknown): number {
  const data = parseBodyObject(body)
  const requested = Number(
    data?.max_completion_tokens ?? data?.max_output_tokens ?? data?.max_tokens ?? 0
  )
  const tokens =
    Number.isFinite(requested) && requested > 0 ? Math.ceil(requested) : DEFAULT_COMPLETION_TOKENS
  return Math.min(Math.max(tokens, MIN_COMPLETION_TOKENS), MAX_COMPLETION_TOKENS)
}

/**
 * Conservative pre-flight cost. Prompt tokens ≈ message characters / 4;
 * completion tokens use the requested cap, or a 2048-token conservative default.
 * The result is a true estimate (not capped at the weekly budget) so callers
 * can reject a request that could not be afforded instead of overspending.
 */
export function estimateRequestCost(
  model: string,
  body: unknown,
  prices: Map<string, ModelPrice> = currentPrices()
): number {
  const price = priceForModel(model, prices)
  const promptTokens = Math.ceil(requestChars(body) / 4)
  const completionTokens = completionTokensFrom(body)
  return clampUSD(promptTokens * price.prompt + completionTokens * price.completion, 0, MAX_MONEY_USD)
}

/** Exact cost from provider-reported token counts. Unknown models use the conservative price. */
export function costFromUsage(
  model: string,
  promptTokens: number,
  completionTokens: number,
  prices: Map<string, ModelPrice> = currentPrices(),
  cachedTokens = 0
): number {
  const price = priceForModel(model, prices)
  const prompt = Number.isFinite(promptTokens) ? Math.max(0, Math.floor(promptTokens)) : 0
  const completion = Number.isFinite(completionTokens) ? Math.max(0, Math.floor(completionTokens)) : 0
  const cached = Number.isFinite(cachedTokens) ? Math.min(prompt, Math.max(0, Math.floor(cachedTokens))) : 0
  const cachedPromptPrice = validPrice(price.cachedPrompt) ? price.cachedPrompt : price.prompt
  return clampUSD((prompt - cached) * price.prompt + cached * cachedPromptPrice + completion * price.completion, 0, MAX_MONEY_USD)
}

// Only a recurring Freemius subscription can renew. A standalone license is not proof.
export function autoRenewal(plan: Record<string, unknown>): boolean | null {
  if (plan.is_paid !== true || ['0', 'lifetime'].includes(String(plan.cycle))) return null
  if (plan.cancel_at_period_end === true) return false
  if (!['active','trialing'].includes(String(plan.status))) return null
  return /^fs:[1-9]\d*$/.test(String(plan.subscription_id)) ? true : null
}

/** Read the resolved plan block returned by weekly_budget_status(). */
function readPlan(raw: unknown): BudgetPlan | null {
  const record = readRpcObject(raw)
  const plan = readRpcObject((record || {})['plan'])
  if (!plan) return null
  return {
    key: String(plan.plan_key || 'access'),
    name: String(plan.plan_name || 'Palama Access'),
    is_paid: plan.is_paid === true,
    status: String(plan.status || 'none'),
    auto_renew: autoRenewal(plan),
    cancel_at_period_end: plan.cancel_at_period_end === true,
    current_period_end: plan.current_period_end ? String(plan.current_period_end) : null,
  }
}

/** Build the exact client contract from an RPC row. Week window is always server-derived. */
export function normalizeBudgetStatus(raw: unknown, now = new Date()): BudgetStatus {
  const record = readRpcObject(raw) || {}
  const numberField = (...keys: string[]): number => {
    for (const key of keys) {
      const n = Number(record[key])
      if (Number.isFinite(n) && n >= 0) return n
    }
    return 0
  }
  // The status RPC uses *_cost_usd; the reserve RPC uses *_usd.
  const used = clampUSD(numberField('used_cost_usd', 'used_usd'))
  const reserved = clampUSD(numberField('reserved_cost_usd', 'reserved_usd'))
  const charged = clampUSD(used + reserved)
  // Plan allowance comes from the RPC (plan_catalog). Only fall back to the
  // Access default when an older RPC row omitted it.
  const plan = readPlan(record)
  const allowance = numberField('weekly_budget_usd', 'budget_usd') || WEEKLY_BUDGET_USD
  // Never display a stale paid allowance alongside the Access plan.
  const budget = Math.max(0.000001, plan && (!plan.is_paid || plan.key === 'access')
    ? Math.min(allowance, WEEKLY_BUDGET_USD) : allowance)
  const remaining = clampUSD(budget - charged, 0, budget)
  const usedPercent = Math.min(100, Math.round((charged / budget) * 10000) / 100)
  const rawExceeded = record.is_exceeded === true || record.allowed === false
  return {
    quota_type: 'cost',
    currency: BUDGET_CURRENCY,
    weekly_budget_usd: budget,
    used_cost_usd: used,
    reserved_cost_usd: reserved,
    remaining_cost_usd: remaining,
    used_percent: usedPercent,
    remaining_percent: Math.round((100 - usedPercent) * 100) / 100,
    is_exceeded: rawExceeded || charged >= budget,
    unknown: false,
    week_start: weekStartUTC(now).toISOString(),
    resets_at: nextResetUTC(now).toISOString(),
    used_tokens: Math.max(0, Math.floor(numberField('used_tokens'))),
    total_quota: 0,
    remaining_tokens: null,
    plan,
  }
}

/** Fail-closed status used whenever the authoritative DB state cannot be verified. */
export function unknownBudgetStatus(now = new Date()): BudgetStatus {
  return {
    quota_type: 'cost',
    currency: BUDGET_CURRENCY,
    weekly_budget_usd: WEEKLY_BUDGET_USD,
    used_cost_usd: 0,
    reserved_cost_usd: 0,
    remaining_cost_usd: 0,
    used_percent: 100,
    remaining_percent: 0,
    is_exceeded: true,
    unknown: true,
    week_start: weekStartUTC(now).toISOString(),
    resets_at: nextResetUTC(now).toISOString(),
    used_tokens: 0,
    total_quota: 0,
    remaining_tokens: null,
    plan: null,
  }
}

export function normalizeBudgetApp(raw?: string | null): BudgetApp {
  const value = String(raw || '').trim().toLowerCase()
  return BUDGET_APPS.includes(value as BudgetApp) ? (value as BudgetApp) : 'palama-cowork'
}

export function newBudgetRequestId(): string {
  return randomUUID()
}

function readRpcObject(data: unknown): Record<string, unknown> | null {
  try {
    let value: unknown = data
    if (typeof value === 'string') value = JSON.parse(value)
    if (Array.isArray(value)) value = value[0]
    if (value && typeof value === 'object') return value as Record<string, unknown>
  } catch {}
  return null
}

/** Minimal service-role surface used by this module (matches supabase-js rpc). */
type BudgetRpcClient = {
  rpc: (
    name: string,
    params?: Record<string, unknown>
  ) => PromiseLike<{ data: unknown; error: unknown }>
}

/** Service-role client, loaded lazily so pure helpers stay importable without Next.js. */
async function budgetAdmin(): Promise<BudgetRpcClient | null> {
  try {
    const { getAdminClient } = await import('@/lib/token-usage')
    return (await getAdminClient()) as BudgetRpcClient | null
  } catch {
    return null
  }
}

/** Best-effort sweep of reservations older than 15 minutes (the RPC also does this atomically). */
export async function releaseStaleReservations(userId?: string): Promise<number> {
  try {
    const admin = await budgetAdmin()
    if (!admin) return 0
    const { data, error } = await admin.rpc(
      'expire_stale_budget_reservations',
      userId ? { p_user_id: userId } : {}
    )
    if (error) return 0
    const n = Number(data)
    return Number.isFinite(n) && n > 0 ? n : 0
  } catch {
    return 0
  }
}

/**
 * Atomically reserve expected cost BEFORE calling the provider.
 * The Postgres function locks the user's weekly state row, so two concurrent
 * requests cannot spend the same balance.
 */
export async function reserveBudget(
  userId: string,
  amountUSD: number,
  requestId: string,
  model: string,
  app: BudgetApp
): Promise<ReserveResult> {
  const failed: ReserveResult = { allowed: false, status: 'unavailable', quota: unknownBudgetStatus() }
  if (!userId || !requestId) return { ...failed, status: 'invalid' }
  try {
    const admin = await budgetAdmin()
    if (!admin) return failed
    await releaseStaleReservations(userId)
    const amount = Math.max(clampUSD(amountUSD, 0, MAX_MONEY_USD), MIN_RESERVATION_USD)
    const { data, error } = await admin.rpc('reserve_budget', {
      p_user_id: userId,
      p_amount: amount,
      p_request_id: requestId,
      p_model: String(model || '').slice(0, 120),
      p_app: normalizeBudgetApp(app),
      p_week_start: weekStartUTC().toISOString(),
    })
    if (error) return { ...failed, status: 'error' }
    const record = readRpcObject(data)
    if (!record) return { ...failed, status: 'error' }
    const allowed = record.allowed === true || record.allowed === 'true'
    const quota = normalizeBudgetStatus(record)
    return {
      allowed,
      status: allowed ? 'reserved' : String(record.status || 'budget_exceeded'),
      quota: allowed ? quota : { ...quota, is_exceeded: true },
    }
  } catch {
    return { ...failed, status: 'error' }
  }
}

/**
 * Settle one reservation exactly once. `actualUSD` may differ from the reserve:
 * Postgres removes the hold and charges the smaller of actual cost and the
 * remaining authoritative budget, so a late, expensive response cannot overspend.
 */
export async function settleBudget(
  requestId: string,
  actualUSD: number,
  promptTokens: number,
  completionTokens: number,
  model: string,
  app: BudgetApp
): Promise<SettleResult> {
  if (!requestId) return { ok: false, status: 'invalid' }
  try {
    const admin = await budgetAdmin()
    if (!admin) return { ok: false, status: 'unavailable' }
    const { data, error } = await admin.rpc('settle_budget', {
      p_request_id: requestId,
      p_actual_usd: clampUSD(actualUSD, 0, MAX_MONEY_USD),
      p_prompt: Math.max(0, Math.floor(Number(promptTokens) || 0)),
      p_completion: Math.max(0, Math.floor(Number(completionTokens) || 0)),
      p_model: String(model || '').slice(0, 120),
      p_app: normalizeBudgetApp(app),
    })
    if (error) return { ok: false, status: 'error' }
    const record = readRpcObject(data)
    const status = String(record?.status || 'settled')
    return {
      ok: status === 'settled',
      status,
      charged_usd: Number(record?.charged_usd) || 0,
    }
  } catch {
    return { ok: false, status: 'error' }
  }
}

/** Full contract for GET /api/usage/quota. Fails closed when DB verification fails. */
export async function getBudgetSnapshot(userId: string) {
  const unavailable = () => ({quota: unknownBudgetStatus(), entitlement: null})
  if (!userId) return unavailable()
  try {
    const admin = await budgetAdmin()
    if (!admin) return unavailable()
    const { data, error } = await admin.rpc('weekly_budget_status', {
      p_user_id: userId,
      p_week_start: weekStartUTC().toISOString(),
    })
    if (error) return unavailable()
    const record = readRpcObject(data)
    if (!record) return unavailable()
    return { quota: normalizeBudgetStatus(record), entitlement: readRpcObject(record.plan) }
  } catch {
    return unavailable()
  }
}

export async function getBudgetStatus(userId: string): Promise<BudgetStatus> {
  return (await getBudgetSnapshot(userId)).quota
}
