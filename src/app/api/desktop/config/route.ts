import { NextResponse } from 'next/server'
import { getDesktopServerConfig } from '@/lib/desktop-config'
import { withoutRetiredModels } from '@/lib/retired-models'

export const dynamic = 'force-dynamic'

/**
 * GET /api/desktop/config — server-managed weekly quota, blocked versions,
 * min supported version, and optional extra models for Palama Desktop.
 */
export async function GET() {
  const cfg = await getDesktopServerConfig(false)
  return NextResponse.json({
    ...cfg,
    // Existing Store builds read latest_version from this policy endpoint.
    latest_version: cfg.latest_store_version,
    ...(Array.isArray(cfg.models) ? { models: withoutRetiredModels(cfg.models) } : {}),
  }, {
    headers: {
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
    },
  })
}
