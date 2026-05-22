import { useCallback, useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import FontAwesome from '@expo/vector-icons/FontAwesome'
import { Picker } from '@react-native-picker/picker'
import { useRouter } from 'expo-router'
import { useAppNav } from '@/lib/AppNavContext'
import { TAB_WEB_PATHS } from '@/lib/tabWebPath'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { useWebViewRef } from '@/lib/WebViewRefContext'
import { scriptSelectBike } from '@/lib/webviewBridge'
import { colors, spacing } from '@/lib/theme'
import type { Bike } from '@/lib/types'

export function AppTopBar() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const { webPath, navigate } = useAppNav()
  const webRef = useWebViewRef()
  const [bikes, setBikes] = useState<Bike[]>([])
  const [bikeId, setBikeId] = useState<number | null>(null)

  const loadBikes = useCallback(async () => {
    try {
      const data = await api.bikes()
      setBikes(data.results)
      if (data.results.length > 0) {
        setBikeId((prev) => {
          const id =
            prev != null && data.results.some((b) => b.id === prev)
              ? prev
              : data.results[0].id
          webRef.current?.injectJavaScript(scriptSelectBike(id))
          return id
        })
      }
    } catch {
      /* web may still have bike from prior session */
    }
  }, [webRef])

  useEffect(() => {
    void loadBikes()
  }, [loadBikes])

  const onBikeChange = (id: number) => {
    setBikeId(id)
    webRef.current?.injectJavaScript(scriptSelectBike(id))
  }

  const refresh = () => webRef.current?.reload()

  const goLog = () => {
    navigate(TAB_WEB_PATHS.log)
    router.navigate('/(app)/(tabs)/log')
  }

  return (
    <View style={styles.bar}>
      <Text style={styles.title}>Motohub</Text>
      {bikes.length > 0 && bikeId != null && (
        <View style={styles.pickerWrap}>
          <Picker
            selectedValue={bikeId}
            onValueChange={(v) => onBikeChange(Number(v))}
            style={styles.picker}
            dropdownIconColor={colors.muted}
          >
            {bikes.map((b) => (
              <Picker.Item key={b.id} label={b.name} value={b.id} />
            ))}
          </Picker>
        </View>
      )}
      <Pressable onPress={refresh} hitSlop={10} style={styles.iconBtn}>
        <FontAwesome name="refresh" size={18} color={colors.muted} />
      </Pressable>
      {webPath !== TAB_WEB_PATHS.log && (
        <Pressable onPress={goLog} hitSlop={10} style={styles.iconBtn}>
          <FontAwesome name="plus-circle" size={20} color="#22d3ee" />
        </Pressable>
      )}
      {user && <Text style={styles.user}>{user.username}</Text>}
      <Pressable
        onPress={async () => {
          await logout()
          router.replace('/(auth)/login')
        }}
        hitSlop={10}
        style={styles.iconBtn}
      >
        <FontAwesome name="sign-out" size={18} color={colors.muted} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    gap: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f1f5f9',
    marginRight: 4,
  },
  pickerWrap: {
    flex: 1,
    minWidth: 0,
    height: 36,
    justifyContent: 'center',
  },
  picker: {
    color: '#f1f5f9',
    height: 36,
  },
  iconBtn: { padding: 6 },
  user: { fontSize: 12, color: colors.muted, maxWidth: 56 },
})
