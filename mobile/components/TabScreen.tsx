import { View, StyleSheet } from 'react-native'
import { MotohubWeb } from './MotohubWeb'

/** Full-height wrapper so WebView gets layout inside bottom tabs. */
export function TabScreen({ path }: { path: string }) {
  return (
    <View style={styles.wrap}>
      <MotohubWeb path={path} />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minHeight: 1, backgroundColor: '#0f172a' },
})
