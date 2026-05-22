import { Slot, useSegments } from 'expo-router'
import { useEffect } from 'react'
import { View, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MotohubWeb } from '@/components/MotohubWeb'
import { AppTopBar } from '@/components/AppTopBar'
import { AppTabBar } from '@/components/AppTabBar'
import { WebViewRefProvider } from '@/lib/WebViewRefContext'
import { AppNavProvider, useAppNav } from '@/lib/AppNavContext'
import { webPathFromTabRoute } from '@/lib/tabWebPath'

const bg = '#0f172a'

function TabChrome() {
  const insets = useSafeAreaInsets()
  const segments = useSegments()
  const { navigate } = useAppNav()

  useEffect(() => {
    const path = '/' + segments.filter((s) => !s.startsWith('(')).join('/')
    const webPath = webPathFromTabRoute(path || '/(tabs)')
    navigate(webPath)
  }, [segments, navigate])

  return (
    <View
      style={[styles.root, { paddingTop: insets.top, backgroundColor: bg }]}
    >
      <AppTopBar />
      <View style={styles.web}>
        <MotohubWeb />
      </View>
      <AppTabBar bottomInset={insets.bottom} />
    </View>
  )
}

export default function TabLayout() {
  return (
    <AppNavProvider>
      <WebViewRefProvider>
        <TabChrome />
        {/* Route outlet only — must not block touches or take layout space */}
        <View style={styles.routeOutlet} pointerEvents="none">
          <Slot />
        </View>
      </WebViewRefProvider>
    </AppNavProvider>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  web: { flex: 1, minHeight: 0 },
  routeOutlet: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    left: -9999,
    top: -9999,
  },
})
