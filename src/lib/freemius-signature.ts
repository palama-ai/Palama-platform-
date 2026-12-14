import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Webhook signature verification — deliberately dependency-free so
 * scripts/test-freemius-webhook.mjs can exercise the real implementation.
 *
 * Three accepted proofs, in order:
 *   1. HMAC-SHA256 hex of the raw body in x-freemius-signature / x-signature /
 *      x-hub-signature-256, computed with the shared secret.
 *   2. The plain shared secret in x-palama-webhook-secret.
 *   3. The shared secret in the webhook URL (?k=… / ?token=… / ?secret=…),
 *      because Freemius's "New Webhook" form offers no signing field at all.
 *
 * Fail-closed: no secret configured → reject everything; a present-but-wrong
 * signature header is a hard failure that can never be downgraded to the URL
 * token. An unsigned payment event must never be able to grant a plan.
 */

export function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(String(a).trim().toLowerCase(), 'utf8')
  const right = Buffer.from(String(b).trim().toLowerCase(), 'utf8')
  if (left.length !== right.length || left.length === 0) return false
  try {
    return timingSafeEqual(left, right)
  } catch {
    return false
  }
}

export function verifyFreemiusSignature(
  rawBody: string,
  headers: Headers,
  secret: string | null | undefined,
  requestUrl?: string | URL | null
): { ok: boolean; reason?: string } {
  if (!secret) return { ok: false, reason: 'webhook_secret_not_configured' }

  const direct = (headers.get('x-palama-webhook-secret') || '').trim()
  if (direct && safeEqualHex(direct, secret)) return { ok: true }

  const signature = (
    headers.get('x-freemius-signature') ||
    headers.get('x-signature') ||
    headers.get('x-hub-signature-256') ||
    ''
  )
    .trim()
    .replace(/^sha256=/i, '')

  if (signature) {
    const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')
    return safeEqualHex(expected, signature)
      ? { ok: true }
      : { ok: false, reason: 'bad_signature' }
  }

  // No signature header: allow the shared secret in the URL query.
  if (requestUrl) {
    try {
      const params = new URL(String(requestUrl)).searchParams
      const token = params.get('k') || params.get('token') || params.get('secret') || ''
      if (token && safeEqualHex(token, secret)) return { ok: true }
    } catch {}
  }

  return { ok: false, reason: 'missing_signature' }
}
