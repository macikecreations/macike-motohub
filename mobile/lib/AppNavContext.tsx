import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react'

type AppNavContextValue = {
  webPath: string
  navigate: (path: string) => void
}

const AppNavContext = createContext<AppNavContextValue | null>(null)

export function AppNavProvider({ children }: { children: ReactNode }) {
  const [webPath, setWebPath] = useState('/')

  const navigate = useCallback((path: string) => {
    const p = path.startsWith('/') ? path : `/${path}`
    setWebPath(p)
  }, [])

  return (
    <AppNavContext.Provider value={{ webPath, navigate }}>
      {children}
    </AppNavContext.Provider>
  )
}

export function useAppNav() {
  const ctx = useContext(AppNavContext)
  if (!ctx) throw new Error('useAppNav outside AppNavProvider')
  return ctx
}
