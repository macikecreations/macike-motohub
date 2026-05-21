import Constants from 'expo-constants'

/** Same Django API as the web app (production or local dev). */
export function getApiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '')
  const fromExtra = (
    Constants.expoConfig?.extra as { apiUrl?: string } | undefined
  )?.apiUrl?.replace(/\/$/, '')
  return fromEnv || fromExtra || 'https://motohub.macike.space/api'
}
