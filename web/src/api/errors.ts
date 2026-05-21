/** Turn Django REST validation errors into a readable message. */
export function parseApiError(body: unknown): string {
  if (!body || typeof body !== 'object') return 'Request failed'
  const b = body as Record<string, unknown>
  if (typeof b.detail === 'string') return b.detail
  if (Array.isArray(b.detail)) return b.detail.map(String).join(', ')
  const parts: string[] = []
  for (const [key, val] of Object.entries(b)) {
    if (key === 'detail') continue
    if (Array.isArray(val)) parts.push(`${key}: ${val.map(String).join(' ')}`)
    else if (typeof val === 'string') parts.push(`${key}: ${val}`)
  }
  return parts.length > 0 ? parts.join(' · ') : 'Request failed'
}
