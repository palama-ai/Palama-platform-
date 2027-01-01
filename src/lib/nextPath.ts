export function isSafeNextPath(nextParam: string | null | undefined): string {
  const raw = String(nextParam || '').trim()
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\') || raw.includes('@')) {
    return '/dashboard'
  }
  try {
    const parsed = new URL(raw, 'https://palama.local')
    if (parsed.origin !== 'https://palama.local' || parsed.pathname.startsWith('//')) return '/dashboard'
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return '/dashboard'
  }
}
