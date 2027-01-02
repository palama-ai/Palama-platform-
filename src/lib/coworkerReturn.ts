export const returnCookie = 'palama_coworker_return'

export function coworkerReturn(value?: string | null) {
  if (!value) return null
  return /^\/auth\/desktop\?state=[a-zA-Z0-9._-]{8,128}(?:&client=(?:mobile|preview))?$/.test(value) ? value : null
}

export function oauthDestination(next: string) {
  const path = coworkerReturn(next)
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = returnCookie + '=' + encodeURIComponent(path || '') +
    '; Path=/; SameSite=Lax; Max-Age=' + (path ? 900 : 0) + secure
  // Use one exact callback URL for Co-Worker, even if the provider drops the query.
  return location.origin + '/auth/callback' + (path ? '' : '?next=' + encodeURIComponent(next))
}
