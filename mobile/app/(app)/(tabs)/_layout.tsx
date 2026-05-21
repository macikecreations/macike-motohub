import FontAwesome from '@expo/vector-icons/FontAwesome'
import { Tabs } from 'expo-router'
import { Pressable } from 'react-native'
import { colors } from '@/lib/theme'
import { useAuth } from '@/lib/auth'
import { router } from 'expo-router'

export default function TabLayout() {
  const { logout } = useAuth()

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitle: 'Macike Motohub',
        headerRight: () => (
          <Pressable
            onPress={async () => {
              await logout()
              router.replace('/(auth)/login')
            }}
            style={{ marginRight: 16 }}
          >
            <FontAwesome name="sign-out" size={20} color={colors.muted} />
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => (
            <FontAwesome name="home" size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="log"
        options={{
          title: 'Log',
          tabBarIcon: ({ color }) => (
            <FontAwesome name="plus-circle" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ color }) => (
            <FontAwesome name="history" size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="bikes"
        options={{
          title: 'Bikes',
          tabBarIcon: ({ color }) => (
            <FontAwesome name="bicycle" size={22} color={color} />
          ),
        }}
      />
    </Tabs>
  )
}
