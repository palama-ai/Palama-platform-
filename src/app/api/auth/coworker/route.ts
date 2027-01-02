import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto'
import { createClient } from '@/utils/supabase/server'
import { getWaitlistStateForUser } from '@/lib/waitlist'

const reply = (data: unknown, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'private, no-store' },
})
const invalid = () => reply({ error: 'Invalid or expired sign-in' }, 400)
const hex = /^[a-f0-9]{64}$/

// The deep link carries only a short-lived sealed ticket. Its verifier never
// leaves the initiating app until redemption over HTTPS.
export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return invalid()
  const secret = process.env.COWORKER_TICKET_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) return reply({ error: 'Sign-in unavailable' }, 503)
  const key = Buffer.from(hkdfSync('sha256',secret,'PalamaLab','coworker-mobile-v1',32))
  try {
    const { challenge, verifier, ticket } = await req.json()
    if (typeof challenge === 'string' && hex.test(challenge)) {
      if (req.headers.get('origin') !== new URL(req.url).origin) return invalid()
      const supabase = await createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || !getWaitlistStateForUser(user).approved) return reply({error:'Sign in first'},401)
      const { data: { session } } = await supabase.auth.getSession()
      if (!session || session.user.id !== user.id) return invalid()
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm',key,iv)
      cipher.setAAD(Buffer.from(challenge))
      const body = cipher.update(JSON.stringify({
        expires: Date.now() + 120000,
        access_token: session.access_token, refresh_token: session.refresh_token,
      }))
      return reply({ ticket: Buffer.concat([iv,body,cipher.final(),cipher.getAuthTag()]).toString('base64url') })
    }
    if (typeof verifier !== 'string' || !hex.test(verifier) ||
        typeof ticket !== 'string' || !/^[\w-]{60,16384}$/.test(ticket)) return invalid()
    const bytes = Buffer.from(ticket,'base64url')
    const decipher = createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12))
    decipher.setAAD(Buffer.from(createHash('sha256').update(verifier).digest('hex')))
    decipher.setAuthTag(bytes.subarray(-16))
    const payload = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(12,-16)),decipher.final()]).toString())
    if (!(payload.expires > Date.now())) return invalid()
    return reply({ access_token: payload.access_token, refresh_token: payload.refresh_token })
  } catch { return invalid() }
}
