import FontAwesome from '@expo/vector-icons/FontAwesome'
import { Pressable, Text, View, StyleSheet } from 'react-native'
import { useAppNav } from '@/lib/AppNavContext'
import { TAB_WEB_PATHS } from '@/lib/tabWebPath'

const tabBarBg = '#0f172a'
const tabBarBorder = '#1e293b'

type TabDef = {
  path: string
  label: string
  icon: React.ComponentProps<typeof FontAwesome>['name']
}

const TABS: TabDef[] = [
  { path: TAB_WEB_PATHS.home, label: 'Home', icon: 'home' },
  { path: TAB_WEB_PATHS.log, label: 'Log', icon: 'plus-circle' },
  { path: TAB_WEB_PATHS.history, label: 'History', icon: 'history' },
  { path: TAB_WEB_PATHS.bikes, label: 'Bikes', icon: 'bicycle' },
  { path: TAB_WEB_PATHS.more, label: 'More', icon: 'bars' },
]

type Props = {
  bottomInset: number
}

export function AppTabBar({ bottomInset }: Props) {
  const { webPath, navigate } = useAppNav()

  return (
    <View
      style={[
        styles.bar,
        {
          paddingBottom: Math.max(bottomInset, 8),
          minHeight: 56 + bottomInset,
        },
      ]}
    >
      {TABS.map((tab) => {
        const active = webPath === tab.path
        const color = active ? '#22d3ee' : '#64748b'
        return (
          <Pressable
            key={tab.path}
            style={styles.btn}
            onPress={() => navigate(tab.path)}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
          >
            <FontAwesome
              name={tab.icon}
              size={tab.icon === 'plus-circle' ? 24 : 20}
              color={color}
            />
            <Text style={[styles.label, { color }]} numberOfLines={1}>
              {tab.label}
            </Text>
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
    paddingTop: 8,
    zIndex: 100,
    elevation: 24,
  },
  btn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 4,
  },
  label: { fontSize: 10, fontWeight: '600' },
})
