import FontAwesome from '@expo/vector-icons/FontAwesome'
import { Tabs, usePathname } from 'expo-router'
import { Pressable, Text, View, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, spacing } from '@/lib/theme'
import { useAuth } from '@/lib/auth'
import { router } from 'expo-router'
import { MotohubWeb } from '@/components/MotohubWeb'
import { webPathFromTabRoute } from '@/lib/tabWebPath'

const tabBarBg = '#0f172a'
const tabBarBorder = '#1e293b'

export default function TabLayout() {
  const { logout, user } = useAuth()
  const insets = useSafeAreaInsets()
  const pathname = usePathname()
  const webPath = webPathFromTabRoute(pathname)

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Text style={styles.topTitle}>Motohub</Text>
        {user && <Text style={styles.topUser}>{user.username}</Text>}
        <Pressable
          onPress={async () => {
            await logout()
            router.replace('/(auth)/login')
          }}
          hitSlop={12}
          style={styles.signOut}
        >
          <FontAwesome name="sign-out" size={18} color={colors.muted} />
        </Pressable>
      </View>

      <View style={styles.webArea}>
        <MotohubWeb key={webPath} path={webPath} />
      </View>

      <Tabs
        screenOptions={{
          headerShown: false,
          lazy: false,
          tabBarActiveTintColor: '#22d3ee',
          tabBarInactiveTintColor: '#64748b',
          tabBarStyle: {
            backgroundColor: tabBarBg,
            borderTopColor: tabBarBorder,
            borderTopWidth: 1,
            height: 56 + insets.bottom,
            paddingBottom: insets.bottom,
            paddingTop: 6,
          },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
          sceneStyle: {
            height: 0,
            maxHeight: 0,
            overflow: 'hidden',
            opacity: 0,
          },
        }}
        style={styles.tabsBarOnly}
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
        <Tabs.Screen
          name="admin"
          options={{
            title: 'Admin',
            href: user?.is_staff ? undefined : null,
            tabBarIcon: ({ color }) => (
              <FontAwesome name="cog" size={22} color={color} />
            ),
          }}
        />
      </Tabs>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: tabBarBg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: tabBarBg,
    borderBottomWidth: 1,
    borderBottomColor: tabBarBorder,
  },
  topTitle: { fontSize: 17, fontWeight: '700', color: '#f1f5f9', flex: 1 },
  topUser: { fontSize: 13, color: colors.muted, marginRight: spacing.sm },
  signOut: { padding: 4 },
  webArea: { flex: 1, minHeight: 1 },
  tabsBarOnly: { flexGrow: 0, flexShrink: 0 },
})
