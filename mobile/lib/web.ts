/** Production website (same UI as desktop). */
export function getWebBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_WEB_URL?.replace(/\/$/, '')
  return fromEnv || 'https://motohub.macike.space'
}
