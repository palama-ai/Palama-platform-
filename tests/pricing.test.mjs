import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PLANS } from '../src/lib/plans.ts'
import { displayPrice } from '../src/app/pricing/displayPrice.ts'

function plan(key, available = true) {
  const item = PLANS.find(p => p.key === key)
  return {
    is_paid: item.isPaid,
    pricing: item.pricing.map(({ cycle, amountUSD }) => ({ cycle, amount_usd: amountUSD, available })),
  }
}

test('Access remains free when comparing annual prices', () => {
  const free = plan('access')
  assert.deepEqual(displayPrice(free, 'annual'), displayPrice(free, 'monthly'))
  assert.equal(displayPrice(free, 'annual').monthly, '$0')
})

test('monthly prices show no annual totals or savings', () => {
  for (const [key, monthly] of [['flow', '$19'], ['prime', '$49']]) {
    assert.deepEqual(displayPrice(plan(key), 'monthly'), { available: true, monthly, total: null, saved: null })
  }
})

test('yearly prices show monthly equivalents but calculate savings from the actual total', () => {
  assert.deepEqual(displayPrice(plan('flow'), 'annual'), {
    available: true, monthly: '$17', total: '$204', saved: '$24',
  })
  assert.deepEqual(displayPrice(plan('prime'), 'annual'), {
    available: true, monthly: '$40.83', total: '$490', saved: '$98',
  })
})

test('a paused annual price remains visible but cannot be purchased through the monthly option', () => {
  const flow = plan('flow')
  flow.pricing.find(p => p.cycle === 'annual').available = false
  assert.equal(displayPrice(flow, 'monthly').available, true)
  assert.deepEqual(displayPrice(flow, 'annual'), {
    available: false, monthly: '$17', total: '$204', saved: '$24',
  })
})

test('a missing or invalid annual price never falls back to monthly checkout', () => {
  const flow = plan('flow')
  for (const invalid of [null, -1, NaN, Infinity, undefined]) {
    const annual = flow.pricing.find(p => p.cycle === 'annual')
    if (invalid === undefined) flow.pricing = flow.pricing.filter(p => p !== annual)
    else annual.amount_usd = invalid
    assert.deepEqual(displayPrice(flow, 'annual'), {
      available: false, monthly: null, total: null, saved: null,
    })
  }
})

test('no savings are advertised without a lower annual price', () => {
  const flow = plan('flow')
  flow.pricing.find(p => p.cycle === 'annual').amount_usd = 228
  assert.equal(displayPrice(flow, 'annual').saved, null)
  flow.pricing = flow.pricing.filter(p => p.cycle !== 'monthly')
  assert.equal(displayPrice(flow, 'annual').saved, null)
})
