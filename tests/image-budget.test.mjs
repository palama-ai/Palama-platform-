import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import * as budget from '../src/lib/budget.ts'

// Run the gateway with an isolated provider and ledger. No real user or network.
const source = readFileSync(new URL('../src/lib/gateway.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
const load = new Function('exports', 'require', 'process', 'fetch', outputText)
const image = { url: 'https://example.test/output.png' }
async function run({ n, used = 0, status = 200, data = [image], timeout = false, retry = false, direct = false } = {}) {
  let sent
  const holds = [], charges = []
  let calls = 0
  const mocks = {
    'next/server': { NextResponse: Response, after() {} },
    '@/lib/security': { checkRateLimit: () => ({ allowed: true }) },
    '@/lib/product-intelligence/model-usage': {
      getRegistryModelPrice: async () => null,
      recordProductModelUsage: async () => {},
    },
    '@/lib/waitlist': { assertApprovedAccess: () => ({ allowed: true }) },
    './account-holds': { checkAccountHold: async () => null },
    '@/lib/bounded-body': { readBoundedBody: response => response.text() },
    '@/lib/budget': {
      ...budget,
      newBudgetRequestId: () => 'reservation',
      reserveBudget(owner, amount, id) {
        holds.push([owner, amount, id])
        const quota = budget.normalizeBudgetStatus({ used_usd: used })
        return { allowed: quota.remaining_cost_usd >= amount, quota }
      },
      async settleBudget(id, amount) {
        charges.push([id, amount])
        if (retry) return { ok: false, status: charges.length === 1 ? 'error' : 'already_settled' }
        return { ok: true }
      },
    },
  }
  const gateway = {}
  load(gateway, name => mocks[name] || {}, {
    env: { PALAMA_GATEWAY_URL: 'https://example.test', PALAMA_GATEWAY_API_KEY: 'test', OPENROUTER_API_KEY: direct ? 'provider-test' : '' },
  }, async (url, init) => {
    sent = { url, ...init }
    calls++
    if (timeout) throw new Error('timeout')
    return Response.json({ data }, { status })
  })
  const response = await gateway.forwardToGateway('/images/generations', {
    method: 'POST', app: 'palama-cowork',
    caller: { kind: 'engine', ownerId: 'sb:user', verifiedUser: { id: 'user' } },
    body: JSON.stringify({ model: 'recraft/recraft-v4.1-flash', prompt: 'woman working', n, aspect_ratio: '1:1', extra: true }),
  })
  return { status: response.status, holds, charges, calls, sent, body: await response.json() }
}

test('Recraft uses the server Images API after budget approval', async () => {
  const result = await run({ direct: true, data: [{ b64_json: 'aW1hZ2U=' }] })
  assert.equal(result.sent.url, 'https://openrouter.ai/api/v1/images')
  assert.equal(result.sent.headers.Authorization, 'Bearer provider-test')
  assert.deepEqual(JSON.parse(result.sent.body), {
    model: 'recraft/recraft-v4.1-flash', prompt: 'woman working', n: 1,
    aspect_ratio: '1:1', response_format: 'b64_json',
  })
  assert.deepEqual(result.charges, [['reservation', 0.007]])
  assert.equal((await run({ direct: true, used: 0.499 })).calls, 0)
  const urlOnly = await run({ direct: true })
  assert.equal(urlOnly.status, 502)
  assert.deepEqual(urlOnly.charges, [['reservation', 0]])
})

test('missing gateway endpoint releases budget without a second provider call', async () => {
  const result = await run({ status: 404 })
  assert.equal(result.body.error.code, 'image_endpoint_missing')
  assert.deepEqual(result.charges, [['reservation', 0]])
  assert.equal(result.calls, 1)
})

test('one Recraft output uses 1.4% of the shared weekly account budget', async () => {
  const result = await run({ data: [{ b64_json: 'aW1hZ2U=' }] })
  assert.equal(result.status, 200)
  assert.deepEqual(result.holds, [['user', 0.007, 'reservation']])
  assert.deepEqual(result.charges, [['reservation', 0.007]])
  const quota = budget.normalizeBudgetStatus({ used_usd: result.charges[0][1] })
  assert.equal(quota.remaining_cost_usd, 0.493)
  assert.equal(quota.used_percent, 1.4)
})
test('reserve all outputs and charge only returned ones', async () => {
  const result = await run({ n: 3, data: [image, {}, image] })
  assert.equal(result.holds[0][1], 0.021)
  assert.deepEqual(result.charges, [['reservation', 0.014]])
})
test('insufficient balance blocks generation before the provider', async () => {
  const result = await run({ used: 0.49, n: 2 })
  assert.equal(result.status, 429)
  assert.equal(result.calls, 0)
  assert.deepEqual(result.charges, [])
})
test('invalid counts cannot reach the provider', async () => {
  for (const n of [0, -1, 1.2, '3', null]) assert.equal((await run({ n })).status, 400)
})
test('empty output, provider rejection and timeout release the hold', async () => {
  for (const opts of [{ data: [] }, { status: 400 }, { timeout: true }]) {
    const result = await run(opts)
    assert.ok(result.status >= 400)
    assert.deepEqual(result.charges, [['reservation', 0]])
  }
})
test('settlement retry reuses the reservation and never regenerates', async () => {
  const result = await run({ retry: true })
  assert.equal(result.calls, 1)
  assert.deepEqual(result.charges, [['reservation', 0.007], ['reservation', 0.007]])
})
