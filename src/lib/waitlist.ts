import { createAdminClient, createClient } from '@/utils/supabase/server'
import { isAdminUser, isUuid } from '@/lib/security'

type Account = {
  id: string
  email?: string | null
  email_confirmed_at?: string | null
  confirmed_at?: string | null
  app_metadata?: Record<string, unknown>
}

// Preserve the status contract for installed desktop and browser versions.
// Only authenticated identity and verification matter, never a queue record.
function accountState(userId: string | null, email: string | null, verified: boolean, isAdmin = false) {
  const approved = Boolean(userId && (verified || isAdmin))
  return {
    authenticated: Boolean(userId),
    userId,
    email,
    emailVerified: verified || isAdmin,
    onboardingCompleted: approved,
    status: approved ? 'approved' as const : 'pending' as const,
    approved,
    isAdmin,
    profile: null,
  }
}

export function getWaitlistStateForUser(user: Account) {
  return accountState(user.id, user.email || null,
    Boolean(user.email_confirmed_at || user.confirmed_at), isAdminUser(user))
}

export async function getWaitlistStateByOwnerId(ownerId: string) {
  const unavailable = accountState(null, null, false)
  if (!isUuid(ownerId)) return unavailable
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const admin = await createAdminClient()
      const { data, error } = await admin.auth.admin.getUserById(ownerId)
      if (!error && data.user) return getWaitlistStateForUser(data.user)
    } catch { /* Fall back to the verification field of the existing RPC. */ }
  }
  try {
    const client = await createClient()
    const { data, error } = await client.rpc('is_waitlist_approved', { p_user_id: ownerId })
    const row = Array.isArray(data) ? data[0] : data
    if (!error && row) return accountState(ownerId, null, row.email_confirmed === true)
  } catch { /* No verified identity available. */ }
  return unavailable
}

export async function assertApprovedAccess(ownerId: string, knownUser?: Account | null) {
  const state = knownUser && knownUser.id === ownerId
    ? getWaitlistStateForUser(knownUser)
    : await getWaitlistStateByOwnerId(ownerId)
  if (state.approved) return { allowed: true, state } as const
  return {
    allowed: false,
    httpStatus: 403,
    code: 'EMAIL_NOT_VERIFIED',
    message: 'Please confirm your email before using Palama.',
    state,
  } as const
}
