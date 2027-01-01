import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const { outputText } = ts.transpileModule(
  readFileSync(new URL('../src/app/api/admin/product-intelligence/users/route.ts', import.meta.url),'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
)
const accounts = Array.from({ length: 237 }, (_, n) => ({
  user_id: String(n),
  email: n === 0 ? null : (n % 2 ? 'User' : 'user') + ((n * 71) % 237) + '@example.test',
  registered_at: new Date(Date.UTC(2026,0,237 - n)).toISOString(),
}))

function mockRoute({ denied = false, failAt = -1 } = {}) {
  const calls = []
  const db = {
    rpc(name, params) {
      calls.push({ name, ...params })
      return { abortSignal() {
        const start = params.p_offset
        if (start === failAt) return { error: true }
        // The database pages by registration date but its JSON array need not be ordered.
        return { data: { items: accounts.slice(start, start + params.p_limit).reverse(), total: accounts.length } }
      } }
    },
  }
  const mocks = {
    'next/server': { NextResponse: Response },
    '@/lib/product-intelligence/admin': {
      requireProductIntelligenceAdmin: () => denied ? { ok:false, response:new Response(null,{status:403}) } : { ok:true, db },
      validProduct: value => value,
      parseAnalyticsWindow: () => ({ from:'2026-01-01', to:'2027-01-01' }),
    },
  }
  const route = {}
  new Function('exports', 'require', outputText)(route, name => mocks[name])
  const get = (sort, page) => route.GET(new Request('https://example.test/users?sort='+sort+'&page='+page+'&page_size=100&plan=flow&search=user'))
  return { get, calls }
}

test('all 237 accounts sort globally with no gaps across the last partial page', async () => {
  for (const sort of ['newest','oldest','az','za']) {
    const { get, calls } = mockRoute()
    const users = []
    for (const page of [0,1,2]) {
      const response = await get(sort,page)
      assert.equal(response.status,200)
      assert.equal(response.headers.get('cache-control'),'private, no-store')
      const result = await response.json()
      assert.equal(result.total,237)
      assert.equal(result.items.length,page === 2 ? 37 : 100)
      users.push(...result.items)
    }
    assert.ok(calls.every(call => call.p_plan === 'flow' && call.p_search === 'user'))
    assert.equal(new Set(users.map(row => row.user_id)).size, 237)
    if (sort === 'az' || sort === 'za') {
      assert.equal(users.at(-1).email, null)
      const numbers = users.slice(0,-1).map(user => Number(user.email.match(/\d+/)[0]))
      assert.deepEqual(numbers,Array.from({length:236},(_,i)=>sort === 'az' ? i+1 : 236-i))
    } else {
      assert.deepEqual(users,sort === 'newest' ? accounts : [...accounts].reverse())
    }
  }
})

test('invalid sort uses newest first and an unavailable batch does not return incomplete results', async () => {
  const { get } = mockRoute()
  assert.deepEqual((await (await get('unknown',0)).json()).items, accounts.slice(0,100))
  assert.equal((await mockRoute({ failAt:100 }).get('az',0)).status,503)
  const denied = mockRoute({ denied:true })
  assert.equal((await denied.get('az',0)).status,403)
  assert.equal(denied.calls.length,0)
})
