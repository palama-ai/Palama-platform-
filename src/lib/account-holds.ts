import { getAdminClient } from './token-usage'

// Only look up the authenticated account. Never pass a task or media here.
export async function checkAccountHold(owner: string): Promise<Response | null> {
  const headers = { 'Cache-Control': 'no-store' }
  try {
    const db = await getAdminClient()
    if (!db) throw new Error('Missing account store')
    const { data, error } = await db.from('safety_holds').select('user_id').eq('user_id', owner).maybeSingle()
    if (error) throw error
    if (!data) return null
    return Response.json({ error: {
      code: 'account_suspended',
      message: 'AI access is suspended. Contact office@palamalab.com to request a review.',
    } }, { status: 403, headers })
  } catch {
    return Response.json({ error: {
      code: 'account_access_unavailable', message: 'Could not verify account access. Please try again later.',
    } }, { status: 503, headers })
  }
}
