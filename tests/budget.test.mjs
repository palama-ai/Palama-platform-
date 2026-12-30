// Focused unit tests for the pure helpers in src/lib/budget.ts.
// Run from "PALAMA FRONT END":  node --test tests/budget.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  WEEKLY_BUDGET_USD,
  weekStartUTC,
  nextResetUTC,
  clampUSD,
  estimateRequestCost,
  costFromUsage,
  normalizeBudgetStatus,
  unknownBudgetStatus,
  normalizeBudgetApp,
} from '../src/lib/budget.ts'

// clampUSD rounds to six decimals, so compare currency values with that tolerance.
const closeTo = (actual, expected, eps = 5e-7) => {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `expected ${expected} ± ${eps}, got ${actual}`
  )
}

test('weekStartUTC returns the UTC Monday of the containing week', () => {
  // 2026-12-10 is a Thursday; Monday is 2026-12-07.
  const thursday = new Date('2026-12-10T20:21:00.000Z')
  assert.equal(weekStartUTC(thursday).toISOString(), '2026-12-07T00:00:00.000Z')

  const sunday = new Date('2026-12-13T23:59:59.999Z')
  assert.equal(weekStartUTC(sunday).toISOString(), '2026-12-07T00:00:00.000Z')

  const monday = new Date('2026-12-07T00:00:00.000Z')
  assert.equal(weekStartUTC(monday).toISOString(), '2026-12-07T00:00:00.000Z')

  // Early-morning UTC edge stays in the same week.
  const late = new Date('2026-12-13T00:30:00.000Z')
  assert.equal(weekStartUTC(late).toISOString(), '2026-12-07T00:00:00.000Z')

  const reset = nextResetUTC(thursday)
  assert.equal(reset.toISOString(), '2026-12-14T00:00:00.000Z')
  assert.equal(reset.getTime() - weekStartUTC(thursday).getTime(), 7 * 24 * 3600 * 1000)
})

test('clampUSD is finite, non-negative and rounds to six decimals', () => {
  assert.equal(clampUSD(Number.NaN), 0)
  assert.equal(clampUSD(Number.POSITIVE_INFINITY, 0, WEEKLY_BUDGET_USD), WEEKLY_BUDGET_USD)
  assert.equal(clampUSD(-3), 0)
  assert.equal(clampUSD(0.7, 0, WEEKLY_BUDGET_USD), WEEKLY_BUDGET_USD)
  assert.equal(clampUSD(0.123456789), 0.123457)
  assert.equal(clampUSD(0), 0)
  assert.equal(clampUSD(0.0000019), 0.000002)
  assert.equal(clampUSD(0.05, 0.1, 0.2), 0.1)
})

test('estimateRequestCost prices messages at ~4 chars/token with a conservative completion', () => {
  // 392 content chars + role overhead ('user' + 4) = 400 chars → 100 prompt tokens;
  // no max_tokens → conservative 2048 completion tokens.
  const body = { messages: [{ role: 'user', content: 'x'.repeat(392) }] }
  const cost = estimateRequestCost('anthropic/claude-3-5-sonnet', JSON.stringify(body))
  // prompt 100 × 3e-6 + completion 2048 × 1.5e-5 = 0.0003 + 0.03072
  closeTo(cost, 100 * 0.000003 + 2048 * 0.000015)
  assert.ok(cost > 0)
  assert.ok(cost <= WEEKLY_BUDGET_USD)
})

test('estimateRequestCost honours an explicit max_tokens cap and clamps it', () => {
  const body = {
    messages: [{ role: 'user', content: 'hello' }],
    max_tokens: 500,
  }
  const cost = estimateRequestCost('openai/gpt-4o-mini', body)
  // ('hello' 5 chars + role overhead 8) = 13 → 4 prompt tokens + 500 completion tokens
  closeTo(cost, 4 * 0.00000015 + 500 * 0.0000006)

  // Completion floor of 256 tokens, isolated from prompt cost by zeroing price.
  const prices = new Map([['gpt-4o-mini', { prompt: 0, completion: 0.0000006 }]])
  const tiny = estimateRequestCost('openai/gpt-4o-mini', { messages: [], max_tokens: 10 }, prices)
  closeTo(tiny, 256 * 0.0000006)
})

test('unknown models are never free', () => {
  const unknown = estimateRequestCost('some-vendor/brand-new-model', {
    messages: [{ role: 'user', content: 'hi' }],
  })
  assert.ok(unknown > 0, `unknown model cost was ${unknown}`)

  const empty = estimateRequestCost('', null)
  assert.ok(empty > 0, `empty model/body cost was ${empty}`)

  const garbage = estimateRequestCost('x', 'not-json{')
  assert.ok(garbage > 0 && Number.isFinite(garbage))
})

test('MODEL_PRICING_JSON (server-only) overrides built-in prices', () => {
  process.env.MODEL_PRICING_JSON = JSON.stringify({
    'vendor/cheap-model': { prompt: 0.000001, completion: 0.000002 },
    'vendor/broken-model': { prompt: 'nope' },
  })
  try {
    const body = { messages: [{ role: 'user', content: 'x'.repeat(392) }] }
    // 100 prompt tokens, 2048 conservative completion tokens.
    closeTo(estimateRequestCost('vendor/cheap-model', body), 100 * 0.000001 + 2048 * 0.000002)
    // Malformed entries must not become free pricing.
    assert.ok(estimateRequestCost('vendor/broken-model', body) > 0)
  } finally {
    delete process.env.MODEL_PRICING_JSON
  }
})

test('estimates above the weekly budget are not silently clamped (they get rejected)', () => {
  const cost = estimateRequestCost('anthropic/claude-opus-4', {
    messages: [{ role: 'user', content: 'hi' }],
    max_tokens: 100_000,
  })
  assert.ok(cost > WEEKLY_BUDGET_USD, `expected > 0.5, got ${cost}`)
})

test('a small prompt with a large non-text payload is not treated as a huge prompt', () => {
  // Images/generations style body: short prompt + big base64 input.
  const cost = estimateRequestCost('some/image-model', {
    prompt: 'a cat',
    input: ['x'.repeat(200_000)],
  })
  assert.ok(cost < WEEKLY_BUDGET_USD, `expected < 0.5, got ${cost}`)
  assert.ok(cost > 0)
})

test('costFromUsage multiplies exact token counts by price', () => {
  closeTo(costFromUsage('anthropic/claude-3-5-sonnet', 1000, 2000), 1000 * 0.000003 + 2000 * 0.000015)
  closeTo(costFromUsage('openai/gpt-4o', 0, 0), 0)
  // Negative/NaN token counts are sanitised, never producing a negative charge.
  assert.equal(costFromUsage('openai/gpt-4o', -50, Number.NaN), 0)
  assert.ok(costFromUsage('totally-unknown', 1000, 1000) > 0)
  const cachedPrices = new Map([['test/model', { prompt: 0.01, completion: 0.02, cachedPrompt: 0.001 }]])
  closeTo(costFromUsage('test/model', 100, 20, cachedPrices, 40), 1.04)
})

test('normalizeBudgetStatus computes used_percent from used + reserved', () => {
  const now = new Date('2026-12-10T20:21:00.000Z')
  const status = normalizeBudgetStatus(
    { used_cost_usd: 0.1, reserved_cost_usd: 0.15, used_tokens: 12345 },
    now
  )
  assert.equal(status.quota_type, 'cost')
  assert.equal(status.currency, 'USD')
  assert.equal(status.weekly_budget_usd, 0.5)
  assert.equal(status.used_cost_usd, 0.1)
  assert.equal(status.reserved_cost_usd, 0.15)
  assert.equal(status.remaining_cost_usd, 0.25)
  assert.equal(status.used_percent, 50)
  assert.equal(status.remaining_percent, 50)
  assert.equal(status.is_exceeded, false)
  assert.equal(status.unknown, false)
  assert.equal(status.used_tokens, 12345)
  assert.equal(status.total_quota, 0)
  assert.equal(status.remaining_tokens, null)
  // Week window comes from the server clock, not from any client-supplied value.
  assert.equal(status.week_start, '2026-12-07T00:00:00.000Z')
  assert.equal(status.resets_at, '2026-12-14T00:00:00.000Z')
})

test('normalizeBudgetStatus reads RPC snake_case fields and caps exhaustion', () => {
  const now = new Date('2026-12-10T20:21:00.000Z')
  const status = normalizeBudgetStatus({ used_usd: 0.3, reserved_usd: 0.2 }, now)
  assert.equal(status.used_cost_usd, 0.3)
  assert.equal(status.reserved_cost_usd, 0.2)
  assert.equal(status.remaining_cost_usd, 0)
  assert.equal(status.used_percent, 100)
  assert.equal(status.is_exceeded, true)

  const rawFalse = normalizeBudgetStatus({ allowed: false }, now)
  assert.equal(rawFalse.is_exceeded, true)
})

test('unknownBudgetStatus fails closed', () => {
  const now = new Date('2026-12-10T20:21:00.000Z')
  const status = unknownBudgetStatus(now)
  assert.equal(status.unknown, true)
  assert.equal(status.is_exceeded, true)
  assert.equal(status.remaining_cost_usd, 0)
  assert.equal(status.used_percent, 100)
  assert.equal(status.remaining_percent, 0)
  assert.equal(status.weekly_budget_usd, WEEKLY_BUDGET_USD)
  assert.equal(status.total_quota, 0)
  assert.equal(status.remaining_tokens, null)
  assert.equal(status.week_start, '2026-12-07T00:00:00.000Z')
})

test('normalizeBudgetApp is restricted to the two products', () => {
  assert.equal(normalizeBudgetApp('palama-cowork'), 'palama-cowork')
  assert.equal(normalizeBudgetApp('palama-browser'), 'palama-browser')
  assert.equal(normalizeBudgetApp(' PALAMA-BROWSER '), 'palama-browser')
  assert.equal(normalizeBudgetApp('attacker-app'), 'palama-cowork')
  assert.equal(normalizeBudgetApp(null), 'palama-cowork')
  assert.equal(normalizeBudgetApp(undefined), 'palama-cowork')
})
