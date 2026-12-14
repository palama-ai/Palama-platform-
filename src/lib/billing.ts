import { getAdminClient } from '@/lib/token-usage'
import {
  DEFAULT_PLAN_KEY,
  PLANS,
  getPlanByKey,
  planCatalogPayload,
  type PlanKey,
} from '@/lib/plans'

/**
 * Server-side billing/entitlement helpers.
 *
 * Reads are cached for a short window because assertApprovedAccess() runs on
 * every gateway request; writes only happen from billing routes and the
 * Freemius webhook.
 */

export type Entitlement = {
  planKey: PlanKey
  planName: string
  isPaid: boolean
  weeklyBudgetUSD: number
  status: string
  subscriptionId: string | null
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
  cycle: string | null
  amountUSD: number | null
  currency: string | null
}

export const ENTITLEMENT_ACTIVE_STATUSES = new Set(['active', 'trialing', 'past_due'])

const ENTITLEMENT_TTL_MS = 5_000
const CATALOG_SYNC_TTL_MS = 5 * 60_000
const MAX_CACHE_ENTRIES = 5_000

const entitlementCache = new Map<string, { at: number; value: Entitlement }>()
let lastCatalogSync = 0
let catalogSyncInFlight: Promise<void> | null = null

export function freeEntitlement(): Entitlement {
  const plan = getPlanByKey(DEFAULT_PLAN_KEY) || PLANS[0]
  return {
    planKey: plan.key,
    planName: plan.name,
    isPaid: false,
    weeklyBudgetUSD: plan.weeklyBudgetUSD,
    status: 'none',
    subscriptionId: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    cycle: null,
    amountUSD: null,
    currency: 'USD',
  }
}

export function normalizeEntitlement(raw: unknown): Entitlement {
  const fallback = freeEntitlement()
  if (!raw || typeof raw !== 'object') return fallback
  const row = raw as Record<string, unknown>
  const planKey = getPlanByKey(String(row.plan_key || ''))?.key || DEFAULT_PLAN_KEY
  const budget = Number(row.weekly_budget_usd)
  return {
    planKey,
    planName: String(row.plan_name || getPlanByKey(planKey)?.name || fallback.planName),
    isPaid: row.is_paid === true,
    weeklyBudgetUSD:
      Number.isFinite(budget) && budget > 0
        ? budget
        : getPlanByKey(planKey)?.weeklyBudgetUSD ?? fallback.weeklyBudgetUSD,
    status: String(row.status || 'none'),
    subscriptionId: row.subscription_id ? String(row.subscription_id) : null,
    currentPeriodEnd: row.current_period_end ? String(row.current_period_end) : null,
    cancelAtPeriodEnd: row.cancel_at_period_end === true,
    cycle: row.cycle ? String(row.cycle) : null,
    amountUSD: Number.isFinite(Number(row.amount_usd)) && row.amount_usd !== null
      ? Number(row.amount_usd)
      : null,
    currency: row.currency ? String(row.currency) : 'USD',
  }
}

export function isPaidEntitlement(entitlement: Entitlement | null | undefined): boolean {
  return Boolean(
    entitlement &&
      entitlement.isPaid &&
      ENTITLEMENT_ACTIVE_STATUSES.has(entitlement.status) &&
      (!entitlement.currentPeriodEnd ||
        Date.parse(entitlement.currentPeriodEnd) > Date.now())
  )
}

/** Resolved plan for an account. Never throws; falls back to Access. */
export async function getEntitlement(userId: string): Promise<Entitlement> {
  if (!userId) return freeEntitlement()

  const cached = entitlementCache.get(userId)
  if (cached && Date.now() - cached.at < ENTITLEMENT_TTL_MS && (!cached.value.currentPeriodEnd || Date.parse(cached.value.currentPeriodEnd) > Date.now())) return cached.value

  let value = freeEntitlement()
  try {
    const admin = await getAdminClient()
    if (admin) {
      const { data, error } = await admin.rpc('user_entitlement', { p_user_id: userId })
      if (!error) value = normalizeEntitlement(data)
      // Best-effort: keep plan_catalog aligned with src/lib/plans.ts.
      void syncPlanCatalog()
    }
  } catch {
    // Keep the free entitlement; the budget gate fails closed independently.
  }

  if (entitlementCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = entitlementCache.keys().next().value
    if (oldest) entitlementCache.delete(oldest)
  }
  entitlementCache.set(userId, { at: Date.now(), value })
  return value
}

export function invalidateEntitlement(userId: string): void {
  if (userId) entitlementCache.delete(userId)
}

/** Mirror the code catalog into Postgres. Safe to call often; cached + deduped. */
export async function syncPlanCatalog(force = false): Promise<void> {
  if (!force && Date.now() - lastCatalogSync < CATALOG_SYNC_TTL_MS) return
  if (catalogSyncInFlight) return catalogSyncInFlight

  catalogSyncInFlight = (async () => {
    try {
      const admin = await getAdminClient()
      if (!admin) return
      const { error } = await admin.rpc('sync_plan_catalog', { p_plans: planCatalogPayload() })
      if (!error) lastCatalogSync = Date.now()
    } catch {
      // Non-fatal: enforcement falls back to the seeded Access allowance.
    } finally {
      catalogSyncInFlight = null
    }
  })()

  return catalogSyncInFlight
}

export type SubscriptionRow = {
  subscription_id: string
  user_id: string | null
  email: string | null
  plan_key: string
  status: string
  cycle: string | null
  amount_usd: number | null
  currency: string | null
  current_period_end: string | null
  cancel_at_period_end: boolean
  updated_at: string
}

/** Newest subscription row for a user (any status), for the billing UI. */
export async function getSubscriptionForUser(userId: string): Promise<SubscriptionRow | null> {
  if (!userId) return null
  try {
    const admin = await getAdminClient()
    if (!admin) return null
    const { data, error } = await admin
      .from('user_subscriptions')
      .select('subscription_id,user_id,email,plan_key,status,cycle,amount_usd,currency,current_period_end,cancel_at_period_end,updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (error || !data) return null
    return data as SubscriptionRow
  } catch {
    return null
  }
}

/**
 * Remember who is about to check out so the webhook can bind the purchase to
 * this account by email even when the browser session is not present (the
 * desktop flow opens /pricing externally).
 */
export async function recordBillingIntent(
  userId: string,
  email: string | null,
  planKey?: PlanKey
): Promise<void> {
  if (!userId) return
  const normalizedEmail = String(email || '').trim().toLowerCase()
  if (!normalizedEmail) return
  try {
    const admin = await getAdminClient()
    if (!admin) return
    await admin.from('user_subscriptions').upsert(
      {
        subscription_id: `intent:${userId}`,
        user_id: userId,
        email: normalizedEmail,
        plan_key: planKey && getPlanByKey(planKey) ? planKey : DEFAULT_PLAN_KEY,
        status: 'pending',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'subscription_id' }
    )
  } catch {
    // Intent is a convenience for webhook matching; checkout still works.
  }
}

/** Find the Supabase user a Freemius purchase belongs to. */
export async function resolveUserByEmail(email: string | null | undefined): Promise<string | null> {
  const wanted = String(email || '').trim().toLowerCase()
  if (!wanted) return null

  try {
    const admin = await getAdminClient()
    if (!admin) return null

    // 1. A checkout intent (or previous purchase) recorded this email.
    const { data: known } = await admin
      .from('user_subscriptions')
      .select('user_id, updated_at')
      .eq('email', wanted)
      .not('user_id', 'is', null)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (known?.user_id) return String(known.user_id)

    // 2. Waitlist profile carries the same email for approved users. Fetch a
    //    small case-insensitive set, then require an exact lowercase match so
    //    a wildcard character in an address can never bind the wrong account.
    const { data: waitlistRows } = await admin
      .from('waitlist_access')
      .select('user_id,email')
      .ilike('email', wanted)
      .limit(10)
    const waitlist = (Array.isArray(waitlistRows) ? waitlistRows : []).find(
      (row) => String(row?.email || '').trim().toLowerCase() === wanted
    )
    if (waitlist?.user_id) return String(waitlist.user_id)

    // 3. Last resort: scan auth users (bounded; webhooks are infrequent).
    for (let page = 1; page <= 5; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
      if (error || !data?.users?.length) break
      const match = data.users.find(
        (user: { email?: string | null }) =>
          String(user.email || '').trim().toLowerCase() === wanted
      )
      if (match?.id) return match.id
      if (data.users.length < 1000) break
    }
  } catch {
    // Unresolved is a valid outcome; the claim endpoint can bind later.
  }

  return null
}

/** Bind an unbound subscription row to a Supabase user. */
export async function bindSubscription(subscriptionId: string, userId: string): Promise<boolean> {
  if (!subscriptionId || !userId) return false
  try {
    const admin = await getAdminClient()
    if (!admin) return false
    const { data, error } = await admin
      .from('user_subscriptions')
      .update({ user_id: userId, updated_at: new Date().toISOString() })
      .eq('subscription_id', subscriptionId)
      .or(`user_id.is.null,user_id.eq.${userId}`)
      .select('subscription_id')
    if (error) return false
    invalidateEntitlement(userId)
    return Array.isArray(data) && data.length > 0
  } catch {
    return false
  }
}

/** All unbound rows for an email, newest first (claim endpoint). */
export async function findUnboundSubscriptionsByEmail(email: string): Promise<SubscriptionRow[]> {
  const wanted = String(email || '').trim().toLowerCase()
  if (!wanted) return []
  try {
    const admin = await getAdminClient()
    if (!admin) return []
    const { data, error } = await admin
      .from('user_subscriptions')
      .select('subscription_id,user_id,email,plan_key,status,cycle,amount_usd,currency,current_period_end,cancel_at_period_end,updated_at')
      .eq('email', wanted)
      .is('user_id', null)
      .order('updated_at', { ascending: false })
      .limit(5)
    if (error || !Array.isArray(data)) return []
    return data as SubscriptionRow[]
  } catch {
    return []
  }
}
