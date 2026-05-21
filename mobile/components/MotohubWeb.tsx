import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { WebView } from 'react-native-webview'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { getWebBaseUrl } from '@/lib/web'
import { colors } from '@/lib/theme'

const ACCESS_KEY = 'motohub_access'
const REFRESH_KEY = 'motohub_refresh'

type Props = {
  path?: string
}

function buildInject(access: string, refresh: string) {
  return `(function(){try{localStorage.setItem('access',${JSON.stringify(access)});localStorage.setItem('refresh',${JSON.stringify(refresh)});}catch(e){}})();true;`
}

export function MotohubWeb({ path = '/' }: Props) {
  const webRef = useRef<WebView>(null)
  const [inject, setInject] = useState<string | null>(null)

  const uri = `${getWebBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`

  const loadTokens = useCallback(async () => {
    const access = await AsyncStorage.getItem(ACCESS_KEY)
    const refresh = await AsyncStorage.getItem(REFRESH_KEY)
    if (access && refresh) {
      setInject(buildInject(access, refresh))
    } else {
      setInject('true;')
    }
  }, [])

  useEffect(() => {
    void loadTokens()
  }, [loadTokens])

  if (inject === null) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    )
  }

  return (
    <WebView
      ref={webRef}
      source={{ uri }}
      injectedJavaScriptBeforeContentLoaded={inject}
      injectedJavaScript={inject}
      onLoadStart={() => void loadTokens()}
      style={styles.web}
      domStorageEnabled
      javaScriptEnabled
      sharedCookiesEnabled
      pullToRefreshEnabled
      allowsBackForwardNavigationGestures
    />
  )
}

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: colors.bg },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
})
