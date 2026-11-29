import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { generateApiKey } from '@/lib/api-keys'
import { assertApprovedAccess } from '@/lib/waitlist'

/** GET /api/keys — list my API keys (no hashes ever leave the server). */
export async function GET() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const access = await assertApprovedAccess(user.id, user)
  if (!access.allowed) {
    return NextResponse.json({ error: access.message, code: access.code }, { status: access.httpStatus })
  }
  const { data, error: dbError } = await supabase
    .from('api_keys')
    .select('id, name, prefix, last_used_at, revoked, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 })
  }
  return NextResponse.json({ keys: data || [] })
}

/** POST /api/keys — disabled (Palama does not sell standalone API access). */
export async function POST() {
  return NextResponse.json(
    { error: 'Standalone API keys are disabled. Connect directly via Palama Desktop.' },
    { status: 403 }
  )
}

/** DELETE /api/keys?id=... — revoke one of my keys. */
export async function DELETE(request: Request) {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const access = await assertApprovedAccess(user.id, user)
  if (!access.allowed) {
    return NextResponse.json({ error: access.message, code: access.code }, { status: access.httpStatus })
  }
  const id = new URL(request.url).searchParams.get('id')
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  }
  const { error: dbError } = await supabase
    .from('api_keys')
    .update({ revoked: true })
    .eq('id', id)
    .eq('user_id', user.id)
  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 })
  }
  return NextResponse.json({ success: true })
}
