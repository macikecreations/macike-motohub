import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { api, clearTokens, isLoggedIn } from './api'
import type { User } from './types'

type AuthContextValue = {
  user: User | null
  loading: boolean
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    if (!(await isLoggedIn())) {
      setUser(null)
      return
    }
    const me = await api.me()
    setUser(me)
  }, [])

  useEffect(() => {
    refreshUser()
      .catch(async () => {
        await clearTokens()
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [refreshUser])

  const logout = async () => {
    await clearTokens()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth outside AuthProvider')
  return ctx
}
