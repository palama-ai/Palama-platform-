import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const source = readFileSync(new URL('../src/app/admin/creators/page.tsx', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
})

function fixture({ role = 'admin', data = [], count = data.length, error = null } = {}) {
  const calls = []
  const user = role ? { app_metadata: { role } } : null
  const query = { returns: () => ({ data, count, error }) }
  for (const method of ['from', 'select', 'eq', 'in', 'order', 'range']) {
    query[method] = (...args) => { calls.push([method, ...args]); return query }
  }
  const mocks = {
    'next/link': { default: 'a' },
    'next/navigation': { redirect: path => { throw new Error('redirect ' + path) } },
    './applicants.module.css': { default: {} },
    '@/lib/security': { isAdminUser: u => u?.app_metadata.role === 'admin' },
    '@/utils/supabase/server': {
      createClient: () => ({ auth: { getUser: () => ({ data: { user } }) } }),
      createAdminClient: () => { calls.push(['admin']); return query },
    },
  }
  const page = {}
  new Function('exports', 'require', outputText)(page, name => mocks[name] ?? require(name))
  const render = async (params = {}) => renderToStaticMarkup(await page.default({ searchParams: Promise.resolve(params) }))
  return { render, calls }
}

test('only admins can start a creator application query', async () => {
  for (const role of [null, 'user']) {
    const { render, calls } = fixture({ role })
    await assert.rejects(render(), role ? /redirect .dashboard/ : /redirect .auth.login/)
    assert.deepEqual(calls, [])
  }
})

const sample = {
  id: '1', full_name: 'Demo Creator', email: 'demo@example.test', category: 'ugc', status: 'pending',
  primary_platform: 'YouTube', audience_size: '5k-25k', channel_url: 'https://example.test/channel',
  created_at: '2026-12-15T00:00:00Z', content_plan: 'My <demo> pitch',
}

test('filtered results include the channel and keep filters during pagination', async () => {
  const { render, calls } = fixture({ data: [sample], count: 50 })
  const html = await render({ page: '2', track: 'ugc', status: 'pending' })
  assert.deepEqual(calls.filter(x => x[0] === 'eq'), [['eq','status','pending'],['eq','category','ugc']])
  assert.deepEqual(calls.at(-1), ['range',20,39])
  assert.match(html, /Demo Creator/)
  assert.match(html, /My &lt;demo&gt; pitch/)
  assert.ok(html.includes('href="https://example.test/channel"'))
  assert.ok(html.includes('status=pending&amp;track=ugc&amp;page=3'))
})

test('malformed channel URLs and unknown filters are ignored', async () => {
  const { render, calls } = fixture({ data: [{ ...sample, channel_url: 'invalid' }] })
  const html = await render({ track:'unknown', page:'-9', status:'other' })
  assert.match(html, /Channel link unavailable/)
  assert.ok(!calls.some(x => x[0] === 'eq'))
  assert.deepEqual(calls.at(-1), ['range',0,19])
})

test('only creator-tagged signups are queried in the separate signup view', async () => {
  const { render, calls } = fixture()
  await render({ view:'signups' })
  assert.deepEqual(calls[1], ['from','waitlist'])
  assert.deepEqual(calls.find(x => x[0] === 'in'), ['in','platform',['creator:tech','creator:productivity','creator:ugc']])
})

test('a database error is distinct from an empty inbox', async () => {
  assert.match(await fixture().render(), /No applications yet/)
  assert.match(await fixture({ error: true }).render(), /Try again/)
})

test('sorts before pagination and keeps sort on refresh, navigation and clear filters', async () => {
  for (const [sort, ascending] of [['az',true],['za',false],['oldest',true],['newest',false]]) {
    for (const view of ['applications','signups']) {
      const { render, calls } = fixture({ count: 45 })
      const html = await render({ view, sort, page:'2', track:'tech' })
      const name = view === 'signups' ? 'email' : 'full_name'
      const key = ['az','za'].includes(sort) ? name : 'created_at'
      assert.deepEqual(calls.find(call => call[0] === 'order'), ['order', key, { ascending }])
      assert.deepEqual(calls.at(-1), ['range',20,39])
      if (sort !== 'newest') {
        assert.ok(html.includes('sort='+sort+'&amp;page=2'))
        assert.ok(html.includes('sort='+sort+'&amp;page=3'))
        assert.ok(html.includes('sort='+sort+'">Clear filters'))
      }
    }
  }
})
