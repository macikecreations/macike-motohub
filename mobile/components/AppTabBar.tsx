import FontAwesome from '@expo/vector-icons/FontAwesome'
import { useRouter, usePathname } from 'expo-router'
import { Pressable, Text, View, StyleSheet } from 'react-native'
import { useAuth } from '@/lib/auth'
import { webPathFromTabRoute } from '@/lib/tabWebPath'

const tabBarBg = '#0f172a'
const tabBarBorder = '#1e293b'

type TabDef = {
  route: '/(app)/(tabs)' | '/(app)/(tabs)/log' | '/(app)/(tabs)/history' | '/(app)/(tabs)/bikes' | '/(app)/(tabs)/admin'
  path: string
  label: string
  icon: React.ComponentProps<typeof FontAwesome>['name']
  staffOnly?: boolean
}

const TABS: TabDef[] = [
  { route: '/(app)/(tabs)', path: '/', label: 'Dashboard', icon: 'home' },
  { route: '/(app)/(tabs)/log', path: '/log', label: 'Log', icon: 'plus-circle' },
  {
    route: '/(app)/(tabs)/history',
    path: '/history',
    label: 'History',
    icon: 'history',
  },
  { route: '/(app)/(tabs)/bikes', path: '/bikes', label: 'Bikes', icon: 'bicycle' },
  {
    route: '/(app)/(tabs)/admin',
    path: '/admin/',
    label: 'Admin',
    icon: 'cog',
    staffOnly: true,
  },
]

type Props = {
  bottomInset: number
}

export function AppTabBar({ bottomInset }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const { user } = useAuth()
  const webPath = webPathFromTabRoute(pathname)

  return (
    <View
      style={[
        styles.bar,
        { paddingBottom: bottomInset, height: 56 + bottomInset },
      ]}
    >
      {TABS.filter((t) => !t.staffOnly || user?.is_staff).map((tab) => {
        const active = webPath === tab.path
        const color = active ? '#22d3ee' : '#64748b'
        return (
          <Pressable
            key={tab.route}
            style={styles.btn}
            onPress={() => router.navigate(tab.route)}
          >
            <FontAwesome
              name={tab.icon}
              size={tab.icon === 'plus-circle' ? 24 : 22}
              color={color}
            />
            <Text style={[styles.label, { color }]}>{tab.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: tabBarBg,
    borderTopWidth: 1,
    borderTopColor: tabBarBorder,
    paddingTop: 6,
  },
  btn: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, fontWeight: '600' },
})
