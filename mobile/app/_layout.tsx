import FontAwesome from '@expo/vector-icons/FontAwesome'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect, useState } from 'react'
import { useFonts } from 'expo-font'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AuthProvider } from '@/lib/auth'
import { applyOtaUpdateIfAvailable } from '@/lib/otaUpdates'

export { ErrorBoundary } from 'expo-router'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  })
  const [otaReady, setOtaReady] = useState(false)

  useEffect(() => {
    if (error) throw error
  }, [error])

  useEffect(() => {
    applyOtaUpdateIfAvailable().finally(() => setOtaReady(true))
  }, [])

  useEffect(() => {
    if (loaded && otaReady) SplashScreen.hideAsync()
  }, [loaded, otaReady])

  if (!loaded) return null

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(app)" />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  )
}
