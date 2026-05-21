import { Redirect, Stack } from 'expo-router'
import { BikeProvider } from '@/lib/bikes'
import { useAuth } from '@/lib/auth'
import { Loader } from '@/components/ui'

export default function AppLayout() {
  const { user, loading } = useAuth()
  if (loading) return <Loader />
  if (!user) return <Redirect href="/(auth)/login" />
  return (
    <BikeProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </BikeProvider>
  )
}
