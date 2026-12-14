import assert from 'node:assert/strict'
import { upgradeLink } from '../src/lib/freemius-upgrade.ts'
import { parseFreemiusEvent } from '../src/lib/freemius-event.ts'

Object.assign(process.env, {
  FREEMIUS_PRODUCT_ID: '123',
  FREEMIUS_API_KEY: 'mock-bearer',
  FREEMIUS_PUBLIC_KEY: 'mock-public',
  FREEMIUS_SECRET_KEY: 'x'.repeat(40),
})
const email = 'buyer@example.test'
const purchase = { email, subscription_id: 'fs:345', freemius_license_id: 456 }
const calls = []
let reject = false
globalThis.fetch = async request => {
  const path = new URL(request.url).pathname
  calls.push(path)
  assert.equal(request.headers.get('authorization'), 'Bearer mock-bearer')
  if (path.endsWith('/subscriptions/345.json')) return Response.json({ id: 345, license_id: 456 })
  assert.ok(path.endsWith('/licenses/456/checkout/link.json'))
  return Response.json(reject ? {} : { settings: { authorization: 'mock-auth' } })
}
for (const cycle of ['monthly', 'annual']) {
  const link = new URL(await upgradeLink(purchase, email, '86214', cycle))
  assert.equal(link.searchParams.get('billing_cycle'), cycle)
  assert.equal(link.searchParams.get('plan_id'), '86214')
  assert.equal(link.searchParams.get('license_id'), '456')
  assert.equal(link.searchParams.get('authorization'), 'mock-auth')
  assert.ok(!link.href.includes('mock-bearer') && !link.href.includes(process.env.FREEMIUS_SECRET_KEY))
}
await upgradeLink({ ...purchase, freemius_license_id: null }, email, '86214', 'monthly')
assert.equal(calls.length, 4)
await assert.rejects(upgradeLink(purchase, 'another@example.test', '86214', 'monthly'))
assert.equal(calls.length, 4)
reject = true
await assert.rejects(upgradeLink(purchase, email, '86214', 'monthly'))
delete process.env.FREEMIUS_API_KEY
await assert.rejects(upgradeLink(purchase, email, '86214', 'monthly'))
assert.equal(calls.length, 5)
const event = parseFreemiusEvent({ objects: { subscription: { id: 345, license_id: 456, plan_id: 86214 } } }, '1')
assert.equal(event.freemiusLicenseId, 456)
assert.equal(event.freemiusPlanId, '86214')
console.log('Freemius upgrade checks passed (offline)')
