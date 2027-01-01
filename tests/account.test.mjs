import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { isSafeNextPath } from '../src/lib/nextPath.ts'

const source = readFileSync(new URL('../src/app/auth/callback/route.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
const load = new Function('exports', 'require', 'process', outputText)
const origin = 'https://accounts.example.test'

async function callback(params, emailVerified = true) {
  const auth = {
    exchangeCodeForSession: async code => ({ error: code !== 'valid' }),
    verifyOtp: async ({ token_hash, type }) => ({ error: token_hash !== 'valid' || type !== params.type }),
    getUser: async () => ({ data: { user: { email: 'user@example.test' } } }),
  }
  const dependencies = {
    'next/server': { NextResponse: Response },
    '@/utils/supabase/server': { createClient: async () => ({ auth }) },
    '@/lib/security': { isSafeNextPath },
    '@/lib/waitlist': { getWaitlistStateForUser: () => ({ emailVerified }) },
  }
  const route = {}
  load(route, name => dependencies[name], { env: { NODE_ENV: 'production' } })
  const response = await route.GET(new Request(origin + '/auth/callback?' + new URLSearchParams(params), {
    headers: { 'x-forwarded-host': 'untrusted.example.test' },
  }))
  const url = new URL(response.headers.get('location'))
  assert.equal(url.origin, origin)
  return url.pathname + url.search + url.hash
}

test('account redirects retain local routes and reject external targets', async () => {
  for (const next of ['https://example.org', '//example.org', '/\\example.org', '/a/..//example.org']) {
    assert.equal(await callback({ code: 'valid', next }), '/dashboard')
  }
  const next = '/dashboard/devices?view=active#list'
  assert.equal(await callback({ code: 'valid', next }), next)
})

test('both recovery link formats lead to the password form', async () => {
  const next = '/auth/reset-password'
  assert.equal(await callback({ code: 'valid', next }), next)
  assert.equal(await callback({ token_hash: 'valid', type: 'recovery' }), next)
})

test('expired recovery links offer another request', async () => {
  const retry = '/auth/forgot-password?expired=1'
  assert.equal(await callback({ code: 'expired', next: '/auth/reset-password' }), retry)
  assert.equal(await callback({ token_hash: 'expired', type: 'recovery' }), retry)
})

test('unverified email keeps the intended destination for later', async () => {
  const path = await callback({ code: 'valid', next: '/dashboard/devices' }, false)
  const url = new URL(path, origin)
  assert.equal(url.pathname, '/auth/verify')
  assert.equal(url.searchParams.get('next'), '/dashboard/devices')
  assert.equal(url.searchParams.get('email'), 'user@example.test')
})
