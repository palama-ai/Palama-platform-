import { createHmac, timingSafeEqual } from 'node:crypto'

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

/** Freemius signs the raw POST body with the product secret key. */
export function verifyFreemiusSignature(
  rawBody: string,
  headers: Headers,
  secret: string | null | undefined
): { ok: boolean; reason?: string } {
  if (!secret) return { ok: false, reason: 'webhook_secret_not_configured' }
  const signature = headers.get('x-signature')?.trim().replace(/^sha256=/i, '')
  if (!signature) return { ok: false, reason: 'missing_signature' }
  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')
  return safeEqualHex(expected, signature)
    ? { ok: true }
    : { ok: false, reason: 'bad_signature' }
}
