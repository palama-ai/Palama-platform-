import { getMiloWaitlistStats } from '@/lib/milo-waitlist.server'
import { NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/utils/supabase/server'
import { isAdminUser } from '@/lib/security'
import { quotaPeriodUTC } from '@/lib/token-usage'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!isAdminUser(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const adminSupabase = await createAdminClient()

    // 1. Real registered users from Supabase Auth
    let totalUsers = 0
    try {
      const { data: usersData, error: usersError } = await adminSupabase.auth.admin.listUsers({ perPage: 1000 })
      if (!usersError && usersData?.users) {
        totalUsers = usersData.users.length
      }
    } catch (e) {
      console.warn('Admin listUsers warning:', e)
    }

    // 2. Real registered machines (if any)
    let totalComputers = 0
    let activeComputers = 0
    try {
      const { data: machines } = await adminSupabase.from('machines').select('id, status, user_id')
      if (Array.isArray(machines)) {
        totalComputers = machines.length
        activeComputers = machines.filter((m) => m.status === 'ready' || m.status === 'running').length
        if (totalUsers === 0) {
          const uniqueUsers = new Set(machines.map((m) => m.user_id).filter(Boolean))
          totalUsers = uniqueUsers.size
        }
      }
    } catch {}

    // 3. Real weekly token usage across all users
    let weeklyTokens = 0
    let weeklyRequests = 0
    try {
      const { week_start } = quotaPeriodUTC()
      const { data: usageRows } = await adminSupabase
        .from('token_usage')
        .select('total_tokens')
        .gte('created_at', week_start)
        .limit(10000)
      if (Array.isArray(usageRows)) {
        weeklyRequests = usageRows.length
        weeklyTokens = usageRows.reduce((acc: number, r) => acc + Math.max(0, Number(r.total_tokens) || 0), 0)
      }
    } catch {}

    const [miloWaitlist, creatorApplications] = await Promise.all([
      getMiloWaitlistStats().catch(() => null),
      (async () => {
        const { count, error } = await adminSupabase
          .from('creator_applications')
          .select('id', { count: 'exact', head: true })
        return error ? null : count ?? null
      })().catch(() => null),
    ])
    return NextResponse.json({
      success: true,
      miloWaitlist,
      creatorApplications,
      totalUsers,
      totalComputers,
      activeComputers,
      weeklyTokens,
      weeklyRequests,
      timestamp: new Date().toISOString(),
    }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Failed to fetch real admin stats:', error)
    return NextResponse.json({ error: 'Failed to fetch admin stats' }, { status: 500 })
  }
}
