import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import ts from 'typescript'

// Run the real handlers with an in-memory waitlist and no account or network access.
function load(path, modules, mode = 'test') {
  const source = readFileSync(new URL('../src/' + path + '.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const result = {}
  new Function('exports', 'require', 'process', outputText)(result, key => {
    assert.ok(Object.hasOwn(modules, key), 'Unexpected module ' + key)
    return modules[key]
  }, { env: { NODE_ENV: mode } })
  return result
}

const sample = { name: ' فاطمة ', email: 'Milo@Example.test ', country: 'ma', locale: 'ar',
  platform: 'ipados', interest: 'study', consent: true }
const signup = load('lib/milo-signup', { './locales': load('lib/locales', {}) })

test('only accepts the supported signup fields, with explicit consent', () => {
  const { data } = signup.validateSignup({ ...sample, role: 'admin', created_at: 'yesterday' })
  assert.deepEqual(data, { ...sample, name: 'فاطمة', email: 'milo@example.test', country: 'MA' })
  assert.equal(signup.validateSignup({ ...sample, interest: '' }).data.interest, null)
  for (const patch of [
    { email: 'milo@a' }, { email: 'a.@example.test' }, { email: 'a@-example.test' },
    { email: 'a@.example.test' }, { email: 'a'.repeat(65) + '@example.test' },
    { name: '  ' }, { country: 'ZZ' }, { platform: 'unknown' }, { interest: {} },
    { consent: 'true' }, { consent: false }, { locale: 'bad' },
  ]) assert.ok(signup.validateSignup({ ...sample, ...patch }).error)
})

test('unique registrations, rolling counts and restricted admin response', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const connections = {
    'node:fs': { mkdirSync() {} },
    'node:sqlite': { DatabaseSync: class { constructor() {
      return { exec: db.exec.bind(db), prepare: db.prepare.bind(db), close() {} }
    } } },
    '@/utils/supabase/server': {},
  }
  const storage = load('lib/milo-waitlist.server', connections)
  const security = load('lib/security', { 'node:crypto': {}, './nextPath': load('lib/nextPath', {}) })
  const { POST } = load('app/api/milo/waitlist/route', {
    '@/lib/bounded-body': load('lib/bounded-body', { 'next/server': { NextResponse: Response } }),
    '@/lib/milo-signup': signup,
    '@/lib/milo-waitlist.server': storage,
    '@/lib/security': security,
  })
  const submit = input => POST(new Request('http://localhost/api/milo/waitlist', {
    method: 'POST', body: JSON.stringify(input), headers: { 'content-type': 'application/json' },
  }))
  assert.deepEqual(await storage.getMiloWaitlistStats(), { total: 0, last7Days: 0 })
  assert.equal((await submit({ ...sample, consent: false })).status, 400)
  assert.equal((await submit({ ...sample, name: 'a'.repeat(4200) })).status, 413)
  const first = await submit(sample)
  assert.equal(first.status, 200)
  const duplicate = await submit({ ...sample, name: 'New', email: 'milo@example.test' })
  assert.equal(duplicate.status, first.status)
  assert.deepEqual(await first.json(), await duplicate.json())
  assert.equal(db.prepare('select name from milo_waitlist').get().name, 'فاطمة')
  db.exec("update milo_waitlist set created_at = '2001-01-01T00:00:00.000Z'")
  await submit({ ...sample, email: 'different@example.test' })
  assert.deepEqual(await storage.getMiloWaitlistStats(), { total: 2, last7Days: 1 })

  let user = null
  const { GET } = load('app/api/admin/stats/route', {
    'next/server': { NextResponse: Response }, '@/lib/security': security,
    '@/lib/milo-waitlist.server': storage, '@/lib/token-usage': { quotaPeriodUTC: () => ({ week_start: '' }) },
    '@/utils/supabase/server': {
      createClient: () => ({ auth: { getUser: () => ({ data: { user } }) } }),
      createAdminClient: () => ({
        auth: { admin: { listUsers: () => ({ data: { users: [] } }) } },
        from: () => ({ select: () => ({ data: [], gte: () => ({ limit: () => ({ data: [] }) }) }) }),
      }),
    },
  })
  assert.equal((await GET()).status, 401)
  user = { app_metadata: { role: 'user' } }
  assert.equal((await GET()).status, 403)
  user = { app_metadata: { role: 'admin' } }
  const stats = await GET()
  assert.equal(stats.status, 200)
  assert.equal(stats.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual((await stats.json()).miloWaitlist, { total: 2, last7Days: 1 })
  for (let n = 0; n < 5; n++) assert.equal((await submit(sample)).status, 200)
  assert.equal((await submit(sample)).status, 429)
})

test('production errors do not silently accept registrations or switch to local storage', async () => {
  const storage = load('lib/milo-waitlist.server', {
    '@/utils/supabase/server': { createAdminClient: () => ({
      from: () => ({ upsert: () => ({ error: true }) }),
      rpc: () => ({ single: () => ({ error: true }) }),
    }) },
  }, 'production')
  await assert.rejects(storage.joinWaitlist(signup.validateSignup(sample).data), /save Milo signup/)
  await assert.rejects(storage.getMiloWaitlistStats(), /load Milo signup/)
})
