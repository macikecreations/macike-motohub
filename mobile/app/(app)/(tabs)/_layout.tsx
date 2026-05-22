import { Tabs } from 'expo-router'
import { View, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MotohubWeb } from '@/components/MotohubWeb'
import { AppTopBar } from '@/components/AppTopBar'
import { AppTabBar } from '@/components/AppTabBar'
import { WebViewRefProvider } from '@/lib/WebViewRefContext'
import { AppNavProvider } from '@/lib/AppNavContext'

const bg = '#0f172a'

export default function TabLayout() {
  const insets = useSafeAreaInsets()
  const tabBarHeight = 56 + insets.bottom

  return (
    <AppNavProvider>
      <WebViewRefProvider>
        <View style={[styles.root, { paddingTop: insets.top, backgroundColor: bg }]}>
          <AppTopBar />
          <View style={[styles.web, { marginBottom: tabBarHeight }]}>
            <MotohubWeb />
          </View>
          <View style={styles.tabBarDock}>
            <AppTabBar bottomInset={insets.bottom} />
          </View>
          <Tabs
            tabBar={() => null}
            screenOptions={{
              headerShown: false,
              sceneStyle: { display: 'none', height: 0 },
            }}
            style={styles.tabsHidden}
          >
            <Tabs.Screen name="index" />
            <Tabs.Screen name="log" />
            <Tabs.Screen name="history" />
            <Tabs.Screen name="bikes" />
            <Tabs.Screen name="more" />
            <Tabs.Screen name="admin" options={{ href: null }} />
          </Tabs>
        </View>
      </WebViewRefProvider>
    </AppNavProvider>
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
  tabsHidden: {
    position: 'absolute',
    width: 0,
    height: 0,
    opacity: 0,
    overflow: 'hidden',
  },
})
