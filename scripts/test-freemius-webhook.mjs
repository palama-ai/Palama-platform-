/**
 * Local checks for the Freemius webhook integration.
 *
 * Usage:
 *   node --experimental-strip-types scripts/test-freemius-webhook.mjs
 *
 * Always runs offline assertions against src/lib/freemius-event.ts.
 *
 * If FREEMIUS_WEBHOOK_URL and FREEMIUS_WEBHOOK_SECRET are both set it also
 * POSTs a signed sample event to that URL — a live end-to-end smoke test:
 *   FREEMIUS_WEBHOOK_URL=http://localhost:3000/api/webhooks/freemius \
 *   FREEMIUS_WEBHOOK_SECRET=whsec_test \
 *   node --experimental-strip-types scripts/test-freemius-webhook.mjs
 */
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { parseFreemiusEvent } from '../src/lib/freemius-event.ts';

// ── 1. Payload shapes ────────────────────────────────────────────────────────

const licenseCreated = {
  id: 'evt_100',
  type: 'license.created',
  objects: {
    user: { id: 55, email: 'Buyer@Example.com', first_name: 'B' },
    plan: { id: 111, name: 'Palama Flow', billing_cycle: 'monthly' },
    license: { id: 9001, plan_id: 111, expiration: '2027-12-13T00:00:00+00:00' },
  },
};
let parsed = parseFreemiusEvent(licenseCreated, 'evt_100');
assert.equal(parsed.type, 'license.created');
assert.equal(parsed.subscriptionId, 'lic:9001');
assert.equal(parsed.email, 'buyer@example.com');
assert.equal(parsed.freemiusUserId, 55);
assert.equal(parsed.freemiusPlanId, '111');
assert.equal(parsed.cycle, 'monthly');
assert.equal(parsed.status, 'active');
assert.equal(parsed.currentPeriodEnd, '2027-12-13T00:00:00.000Z');
assert.equal(parsed.cancelAtPeriodEnd, false);

// Cancellation keeps access until the paid period ends.
const futureEnd = new Date(Date.now() + 10 * 86400_000).toISOString();
const subscriptionCancelled = {
  id: 'evt_101',
  type: 'subscription.cancelled',
  objects: {
    subscription: { id: 77, plan_id: 111, status: 'cancelled', current_period_end: futureEnd, billing_cycle: 'monthly' },
  },
};
parsed = parseFreemiusEvent(subscriptionCancelled, 'evt_101');
assert.equal(parsed.subscriptionId, 'fs:77');
assert.equal(parsed.status, 'active');
assert.equal(parsed.cancelAtPeriodEnd, true);
assert.equal(parsed.currentPeriodEnd, futureEnd);

// A cancellation whose period already passed is no longer entitled.
parsed = parseFreemiusEvent(
  { id: 'evt_102', type: 'subscription.cancelled', objects: { subscription: { id: 77, status: 'cancelled', current_period_end: '2020-01-01T00:00:00Z' } } },
  'evt_102'
);
assert.equal(parsed.status, 'cancelled');

// Refunds and expiry.
parsed = parseFreemiusEvent({ id: 'evt_103', type: 'payment.refunded', objects: { payment: { amount: 1900, currency: 'usd' } } }, 'evt_103');
assert.equal(parsed.status, 'refunded');
assert.equal(parsed.amountUSD, 19);
assert.equal(parsed.currency, 'USD');
parsed = parseFreemiusEvent({ id: 'evt_104', type: 'license.expired', objects: { license: { id: 42 } } }, 'evt_104');
assert.equal(parsed.status, 'expired');
assert.equal(parsed.subscriptionId, 'lic:42');

// Unknown event → never a paid grant and never a crash.
parsed = parseFreemiusEvent({ hello: 'world' }, 'sha256:abc');
assert.equal(parsed.status, 'active');
assert.equal(parsed.freemiusPlanId, null);
assert.equal(parsed.email, '');
assert.equal(parsed.subscriptionId, 'evt:sha256:abc');

// On-hold / past_due mapping.
parsed = parseFreemiusEvent({ id: 'evt_105', type: 'subscription.updated', objects: { subscription: { id: 9, status: 'on-hold' } } }, 'evt_105');
assert.equal(parsed.status, 'past_due');

console.log('Freemius event parsing: all checks passed');

// ── 2. Optional live webhook smoke test ─────────────────────────────────────

const url = process.env.FREEMIUS_WEBHOOK_URL;
const secret = process.env.FREEMIUS_WEBHOOK_SECRET;
if (url && secret) {
  const body = JSON.stringify({
    id: `evt_local_${randomUUID()}`,
    type: 'license.created',
    objects: {
      user: { id: 1, email: 'smoke-test@example.com' },
      plan: { id: 111 },
      license: { id: 1, plan_id: 111 },
    },
  });
  const signature = createHmac('sha256', secret).update(body).digest('hex');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-freemius-signature': signature },
    body,
  });
  console.log(`Live webhook POST ${url} → ${res.status} ${await res.text()}`);
  if (res.status >= 400) process.exitCode = 1;
} else {
  console.log('Live webhook test skipped (FREEMIUS_WEBHOOK_URL / FREEMIUS_WEBHOOK_SECRET not set)');
}

// ── 3. Webhook authentication ───────────────────────────────────────────────
//
// Freemius's "New Webhook" form has no signing field, so the URL token is the
// practical proof — but a wrong signature header must still hard-fail.

const { verifyFreemiusSignature } = await import('../src/lib/freemius-signature.ts');
const SECRET = 'whsec_local_test';
const BODY = JSON.stringify({ id: 'evt_auth', type: 'license.created' });
const hmac = (body, secret) => createHmac('sha256', secret).update(body).digest('hex');
const hdrs = (obj) => new Headers(obj);
const URL_OK = 'https://example.com/api/webhooks/freemius?k=' + encodeURIComponent(SECRET);
const URL_BAD = 'https://example.com/api/webhooks/freemius?k=wrong-secret';

// No secret configured → reject everything.
assert.equal(verifyFreemiusSignature(BODY, hdrs({}), null, URL_OK).ok, false);
assert.equal(verifyFreemiusSignature(BODY, hdrs({}), '', URL_OK).reason, 'webhook_secret_not_configured');

// Signature header paths.
assert.equal(verifyFreemiusSignature(BODY, hdrs({ 'x-freemius-signature': hmac(BODY, SECRET) }), SECRET).ok, true);
assert.equal(verifyFreemiusSignature(BODY, hdrs({ 'x-signature': 'sha256=' + hmac(BODY, SECRET) }), SECRET).ok, true);
assert.equal(verifyFreemiusSignature(BODY, hdrs({ 'x-hub-signature-256': hmac(BODY, SECRET) }), SECRET).ok, true);
assert.equal(verifyFreemiusSignature(BODY, hdrs({ 'x-palama-webhook-secret': SECRET }), SECRET).ok, true);

// Tampered body / wrong secret.
assert.equal(verifyFreemiusSignature(BODY + ' ', hdrs({ 'x-freemius-signature': hmac(BODY, SECRET) }), SECRET).reason, 'bad_signature');
assert.equal(verifyFreemiusSignature(BODY, hdrs({ 'x-freemius-signature': hmac(BODY, 'other') }), SECRET).reason, 'bad_signature');

// URL token paths (the Freemius form case).
assert.equal(verifyFreemiusSignature(BODY, hdrs({}), SECRET, URL_OK).ok, true);
assert.equal(verifyFreemiusSignature(BODY, hdrs({}), SECRET, URL_BAD).reason, 'missing_signature');
assert.equal(verifyFreemiusSignature(BODY, hdrs({}), SECRET).reason, 'missing_signature');

// A wrong signature header can never be downgraded to a valid URL token.
assert.equal(
  verifyFreemiusSignature(BODY, hdrs({ 'x-freemius-signature': hmac(BODY, 'other') }), SECRET, URL_OK).reason,
  'bad_signature'
);

console.log('Webhook authentication: all checks passed');
