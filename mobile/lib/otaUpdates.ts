import * as Updates from 'expo-updates'

/** Pull JS bundle updates from Expo (no new APK). Skipped in dev / Expo Go. */
export async function applyOtaUpdateIfAvailable(): Promise<void> {
  if (__DEV__) return
  if (!Updates.isEnabled) return

  try {
    const result = await Updates.checkForUpdateAsync()
    if (!result.isAvailable) return

    await Updates.fetchUpdateAsync()
    await Updates.reloadAsync()
  } catch {
    // Offline or misconfigured channel — app keeps running on cached bundle.
  }
}
