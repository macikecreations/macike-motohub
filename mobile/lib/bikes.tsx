import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { api } from './api'
import type { Bike } from './types'
import { useAuth } from './auth'

const BIKE_KEY = 'motohub_selected_bike_id'

type BikeContextValue = {
  bikes: Bike[]
  selectedBike: Bike | null
  selectedBikeId: number | null
  loading: boolean
  setSelectedBikeId: (id: number) => void
  reloadBikes: () => Promise<void>
}

const BikeContext = createContext<BikeContextValue | null>(null)

export function BikeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [bikes, setBikes] = useState<Bike[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  const reloadBikes = useCallback(async () => {
    const res = await api.bikes()
    setBikes(res.results)
    if (res.results.length === 0) {
      setSelectedId(null)
      await AsyncStorage.removeItem(BIKE_KEY)
      return
    }
    const stored = await AsyncStorage.getItem(BIKE_KEY)
    const storedId = stored ? Number(stored) : null
    const pick =
      res.results.find((b) => b.id === storedId) ?? res.results[0]
    setSelectedId(pick.id)
    await AsyncStorage.setItem(BIKE_KEY, String(pick.id))
  }, [])

  useEffect(() => {
    if (!user) {
      setBikes([])
      setSelectedId(null)
      return
    }
    setLoading(true)
    reloadBikes()
      .catch(() => setBikes([]))
      .finally(() => setLoading(false))
  }, [user, reloadBikes])

  const setSelectedBikeId = (id: number) => {
    setSelectedId(id)
    void AsyncStorage.setItem(BIKE_KEY, String(id))
  }

  const selectedBike =
    bikes.find((b) => b.id === selectedId) ?? bikes[0] ?? null

  return (
    <BikeContext.Provider
      value={{
        bikes,
        selectedBike,
        selectedBikeId: selectedId,
        loading,
        setSelectedBikeId,
        reloadBikes,
      }}
    >
      {children}
    </BikeContext.Provider>
  )
}

export function useBikes() {
  const ctx = useContext(BikeContext)
  if (!ctx) throw new Error('useBikes outside BikeProvider')
  return ctx
}
