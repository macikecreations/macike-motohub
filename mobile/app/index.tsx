import { Redirect } from 'expo-router'
import { useAuth } from '@/lib/auth'
import { Loader } from '@/components/ui'

export default function Index() {
  const { user, loading } = useAuth()
  if (loading) return <Loader />
  if (user) return <Redirect href="/(app)/(tabs)" />
  return <Redirect href="/(auth)/login" />
}
