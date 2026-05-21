import { Slot, usePathname } from 'expo-router'
import { View, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MotohubWeb } from '@/components/MotohubWeb'
import { AppTopBar } from '@/components/AppTopBar'
import { AppTabBar } from '@/components/AppTabBar'
import { WebViewRefProvider } from '@/lib/WebViewRefContext'
import { webPathFromTabRoute } from '@/lib/tabWebPath'

const bg = '#0f172a'

export default function TabLayout() {
  const insets = useSafeAreaInsets()
  const pathname = usePathname()
  const webPath = webPathFromTabRoute(pathname)
  const tabBarHeight = 56 + insets.bottom

  return (
    <WebViewRefProvider>
      <View style={[styles.root, { paddingTop: insets.top, backgroundColor: bg }]}>
        <AppTopBar />
        <View style={[styles.web, { marginBottom: tabBarHeight }]}>
          <MotohubWeb key={webPath} path={webPath} />
        </View>
        <View style={styles.tabBarDock}>
          <AppTabBar bottomInset={insets.bottom} />
        </View>
        {/* Keeps Expo tab routes in sync; no visible UI */}
        <View style={styles.slotHidden} pointerEvents="none">
          <Slot />
        </View>
      </View>
    </WebViewRefProvider>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  web: { flex: 1, minHeight: 0 },
  tabBarDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  slotHidden: {
    position: 'absolute',
    width: 0,
    height: 0,
    opacity: 0,
    overflow: 'hidden',
  },
})
