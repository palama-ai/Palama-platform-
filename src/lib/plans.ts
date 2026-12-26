/**
 * Plan catalog — the authoritative list of Palama plans.
 *
 * Weekly allowances here are mirrored into Postgres by `sync_plan_catalog()`
 * (PALAMA_BILLING_SQL.sql) and enforced by reserve_budget()/weekly_budget_status().
 * Change a value here, and the running gate follows it after the next sync
 * (the billing status route and the Freemius webhook both trigger a sync).
 *
 * Billing price ids are public checkout identifiers and come from env. Secrets
 * never live here.
 */

export type PlanKey = 'access' | 'flow' | 'prime'
export type BillingCycle = 'monthly' | 'quarterly' | 'annual' | 'lifetime'

export type PlanPricing = {
  cycle: BillingCycle
  /** Display-only price shown on /pricing. Never used for enforcement. */
  amountUSD: number
  periodLabel: string
  /** e.g. "$17/mo billed yearly ($204 every 12 months)" */
  note?: string
}

export type PlanDefinition = {
  key: PlanKey
  name: string
  tagline: string
  weeklyBudgetUSD: number
  isPaid: boolean
  sortOrder: number
  pricing: PlanPricing[]
  features: string[]
  badge?: string
}

/** Base allowance: 1× Access. Flow = 6×, Prime = 18× (marketing copy). */
export const ACCESS_WEEKLY_BUDGET_USD = 0.5

export const PLANS: PlanDefinition[] = [
  {
    key: 'access',
    name: 'Palama Access',
    tagline: 'Get started with Palama.',
    weeklyBudgetUSD: ACCESS_WEEKLY_BUDGET_USD,
    isPaid: false,
    sortOrder: 10,
    pricing: [{ cycle: 'monthly', amountUSD: 0, periodLabel: 'Free' }],
    features: [
      'Access to Palama Co-Worker.',
      'Access to Palama Browser.',
      'Essential AI capabilities.',
      'Basic usage allowance.',
      'Explore the Palama ecosystem at no cost.',
    ],
  },
  {
    key: 'flow',
    name: 'Palama Flow',
    tagline: 'More capacity for your everyday work.',
    weeklyBudgetUSD: ACCESS_WEEKLY_BUDGET_USD * 6,
    isPaid: true,
    sortOrder: 20,
    badge: 'Most popular',
    pricing: [
      { cycle: 'monthly', amountUSD: 19, periodLabel: '/ month' },
      {
        cycle: 'annual',
        amountUSD: 204,
        periodLabel: '/ year',
        note: '$17/month when billed yearly',
      },
    ],
    features: [
      '6× the weekly usage of Palama Access.',
      'Full access to Palama Co-Worker.',
      'Full access to Palama Browser.',
      'More room for complex tasks and workflows.',
    ],
  },
  {
    key: 'prime',
    name: 'Palama Prime',
    tagline: 'More capacity for demanding workflows.',
    weeklyBudgetUSD: ACCESS_WEEKLY_BUDGET_USD * 18,
    isPaid: true,
    sortOrder: 30,
    pricing: [
      { cycle: 'monthly', amountUSD: 49, periodLabel: '/ month' },
      {
        cycle: 'annual',
        amountUSD: 490,
        periodLabel: '/ year',
        note: '$40.83/month when billed yearly — 2 months free',
      },
    ],
    features: [
      '18× the weekly usage of Palama Access.',
      '3× the usage capacity of Palama Flow.',
      'Full access to Palama Co-Worker.',
      'Full access to Palama Browser.',
      'Higher capacity for intensive and multi-step tasks.',
    ],
  },
]

export const DEFAULT_PLAN_KEY: PlanKey = 'access'

const env = (name: string): string => (process.env[name] || '').trim()

export function getPlanByKey(key: string | null | undefined): PlanDefinition | null {
  const wanted = String(key || '').trim().toLowerCase()
  return PLANS.find((plan) => plan.key === wanted) || null
}

/**
 * Freemius plan ids per billing cycle, e.g.
 * { flow: { monthly: '123', annual: '456' }, prime: { monthly: '789', annual: '790' } }.
 * Empty strings mean "not configured" and hide that option in the UI.
 */
export function getFreemiusPlanIds(): Record<string, Partial<Record<BillingCycle, string>>> {
  return {
    flow: {
      monthly: env('FREEMIUS_PLAN_FLOW_MONTHLY'),
      annual: env('FREEMIUS_PLAN_FLOW_ANNUAL'),
    },
    prime: {
      monthly: env('FREEMIUS_PLAN_PRIME_MONTHLY'),
      annual: env('FREEMIUS_PLAN_PRIME_ANNUAL'),
    },
  }
}

/** Paddle price ids for the live or sandbox catalog selected in the dashboard. */
export function getPaddlePriceIds(): Record<string, Partial<Record<BillingCycle, string>>> {
  return {
    flow: {
      monthly: env('PADDLE_PRICE_FLOW_MONTHLY'),
      annual: env('PADDLE_PRICE_FLOW_ANNUAL'),
    },
    prime: {
      monthly: env('PADDLE_PRICE_PRIME_MONTHLY'),
      annual: env('PADDLE_PRICE_PRIME_ANNUAL'),
    },
  }
}

/** Resolve a Freemius plan id coming back from a webhook to our plan key. */
export function resolvePlanByFreemiusPlanId(planId: string | number | null | undefined): PlanKey | null {
  const wanted = String(planId ?? '').trim()
  if (!wanted) return null
  const ids = getFreemiusPlanIds()
  for (const [key, cycles] of Object.entries(ids)) {
    for (const id of Object.values(cycles)) {
      if (id && String(id) === wanted) return key as PlanKey
    }
  }
  // Database catalog may hold ids that were configured after boot.
  return null
}

/** JSON payload for sync_plan_catalog() — keeps Postgres aligned with this file. */
export function planCatalogPayload(): Array<{
  plan_key: string
  name: string
  weekly_budget_usd: number
  freemius_plan_ids: Record<string, string>
  paddle_price_ids: Record<string, string>
  is_paid: boolean
  sort_order: number
}> {
  const ids = getFreemiusPlanIds()
  const paddleIds = getPaddlePriceIds()
  return PLANS.map((plan) => ({
    plan_key: plan.key,
    name: plan.name,
    weekly_budget_usd: plan.weeklyBudgetUSD,
    freemius_plan_ids: (ids[plan.key] || {}) as Record<string, string>,
    paddle_price_ids: (paddleIds[plan.key] || {}) as Record<string, string>,
    is_paid: plan.isPaid,
    sort_order: plan.sortOrder,
  }))
}

export function isPlanKey(value: unknown): value is PlanKey {
  return typeof value === 'string' && PLANS.some((plan) => plan.key === value)
}
