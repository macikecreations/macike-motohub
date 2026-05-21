import { createContext, useContext, useRef, type RefObject } from 'react'
import type { WebView } from 'react-native-webview'

const WebViewRefContext = createContext<RefObject<WebView | null> | null>(null)

export function WebViewRefProvider({ children }: { children: React.ReactNode }) {
  const ref = useRef<WebView | null>(null)
  return (
    <WebViewRefContext.Provider value={ref}>{children}</WebViewRefContext.Provider>
  )
}

export function useWebViewRef() {
  const ref = useContext(WebViewRefContext)
  if (!ref) throw new Error('useWebViewRef outside WebViewRefProvider')
  return ref
}
