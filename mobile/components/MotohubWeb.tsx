import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { WebView, type WebViewNavigation } from 'react-native-webview'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { getWebBaseUrl } from '@/lib/web'
import { useWebViewRef } from '@/lib/WebViewRefContext'
import { scriptNavigate } from '@/lib/webviewBridge'
import { colors, spacing } from '@/lib/theme'

const ACCESS_KEY = 'motohub_access'
const REFRESH_KEY = 'motohub_refresh'

type Props = {
  path?: string
}

function buildInject(access: string | null, refresh: string | null) {
  const parts = [
    "try{localStorage.setItem('motohub_app','1');document.documentElement.classList.add('motohub-app-embed');}catch(e){}",
  ]
  if (access && refresh) {
    parts.push(
      `localStorage.setItem('access',${JSON.stringify(access)});`,
      `localStorage.setItem('refresh',${JSON.stringify(refresh)});`,
    )
  }
  return `(function(){${parts.join('')}})();true;`
}

export function MotohubWeb({ path = '/' }: Props) {
  const webRef = useWebViewRef()
  const [inject, setInject] = useState<string | null>(null)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)

  const base = getWebBaseUrl()
  const pathPart = path.startsWith('/') ? path : `/${path}`
  const uri = `${base}${pathPart}${pathPart.includes('?') ? '&' : '?'}app=1`

  const loadTokens = useCallback(async () => {
    const access = await AsyncStorage.getItem(ACCESS_KEY)
    const refresh = await AsyncStorage.getItem(REFRESH_KEY)
    setInject(buildInject(access, refresh))
  }, [])

  useEffect(() => {
    void loadTokens()
  }, [loadTokens])

  useEffect(() => {
    if (!inject) return
    webRef.current?.injectJavaScript(scriptNavigate(path, base))
  }, [path, base, inject, webRef])

  const reinject = useCallback(async () => {
    const access = await AsyncStorage.getItem(ACCESS_KEY)
    const refresh = await AsyncStorage.getItem(REFRESH_KEY)
    webRef.current?.injectJavaScript(buildInject(access, refresh))
  }, [webRef])

  if (inject === null) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    )
  }

  if (loadError) {
    return (
      <View style={styles.loader}>
        <Text style={styles.errorTitle}>Page did not load</Text>
        <Text style={styles.errorBody}>{loadError}</Text>
        <Text
          style={styles.retry}
          onPress={() => {
            setLoadError('')
            setLoading(true)
            webRef.current?.reload()
          }}
        >
          Tap to retry
        </Text>
      </View>
    )
  }

  return (
    <View style={styles.wrap}>
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      )}
      <WebView
        ref={webRef}
        source={{ uri }}
        injectedJavaScriptBeforeContentLoaded={inject}
        onLoadStart={() => {
          setLoading(true)
          void reinject()
        }}
        onLoadEnd={() => {
          setLoading(false)
          void reinject()
        }}
        onNavigationStateChange={(nav: WebViewNavigation) => {
          if (!nav.loading) setLoading(false)
        }}
        onError={() => {
          setLoading(false)
          setLoadError(`Could not load ${uri}`)
        }}
        onHttpError={(e) => {
          if (e.nativeEvent.statusCode >= 400) {
            setLoading(false)
            setLoadError(`Server error ${e.nativeEvent.statusCode}`)
          }
        }}
        onRenderProcessGone={() => webRef.current?.reload()}
        style={styles.web}
        domStorageEnabled
        javaScriptEnabled
        sharedCookiesEnabled
        pullToRefreshEnabled
        allowsBackForwardNavigationGestures
        setBuiltInZoomControls={false}
        setDisplayZoomControls={false}
        originWhitelist={['https://*', 'http://*']}
        nestedScrollEnabled
        overScrollMode="always"
        setSupportMultipleWindows={false}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minHeight: 0, backgroundColor: '#0f172a' },
  web: { flex: 1, backgroundColor: '#0f172a' },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    padding: spacing.lg,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    zIndex: 2,
  },
  errorTitle: { color: '#f1f5f9', fontWeight: '700', fontSize: 16, marginBottom: 8 },
  errorBody: { color: colors.muted, textAlign: 'center', marginBottom: spacing.md },
  retry: { color: colors.accent, fontWeight: '600' },
})
