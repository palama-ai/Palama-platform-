import { createClient } from '@/utils/supabase/server'
import type { User } from '@supabase/supabase-js'

/**
 * Resolve the signed-in user for a billing route.
 * Accepts the web cookie session and a Supabase JWT in the Authorization
 * header (the desktop app uses the latter when calling the platform).
 */
export async function resolveBillingUser(request: Request): Promise<User | null> {
  const supabase = await createClient().catch(() => null)
  if (!supabase) return null

  try {
    const { data } = await supabase.auth.getUser()
    if (data?.user) return data.user
  } catch {}

  const bearer = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim()
  if (bearer.split('.').length === 3) {
    try {
      const { data } = await supabase.auth.getUser(bearer)
      if (data?.user) return data.user
    } catch {}
  }

  return null
}
