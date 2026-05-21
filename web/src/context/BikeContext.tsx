import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { api } from '../api/client'
import type { Bike } from '../api/types'

interface BikeContextValue {
  bikes: Bike[]
  selectedBikeId: number | null
  selectedBike: Bike | null
  loading: boolean
  setSelectedBikeId: (id: number) => void
  reloadBikes: () => Promise<void>
}

const BikeContext = createContext<BikeContextValue | null>(null)
const STORAGE_KEY = 'motohub_selected_bike'

export function BikeProvider({ children }: { children: ReactNode }) {
  const [bikes, setBikes] = useState<Bike[]>([])
  const [selectedBikeId, setSelectedBikeIdState] = useState<number | null>(
    () => {
      const raw = localStorage.getItem(STORAGE_KEY)
      return raw ? Number(raw) : null
    },
  )
  const [loading, setLoading] = useState(true)

  const reloadBikes = useCallback(async () => {
    const data = await api.bikes()
    setBikes(data.results)
    if (data.results.length === 0) {
      setSelectedBikeIdState(null)
      localStorage.removeItem(STORAGE_KEY)
      return
    }
    const stored = localStorage.getItem(STORAGE_KEY)
    const id = stored ? Number(stored) : data.results[0].id
    const exists = data.results.some((b) => b.id === id)
    const nextId = exists ? id : data.results[0].id
    setSelectedBikeIdState(nextId)
    localStorage.setItem(STORAGE_KEY, String(nextId))
  }, [])

  useEffect(() => {
    reloadBikes()
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [reloadBikes])

  useEffect(() => {
    const onBikeChange = () => {
      void reloadBikes()
    }
    window.addEventListener('motohub-bike-change', onBikeChange)
    return () => window.removeEventListener('motohub-bike-change', onBikeChange)
  }, [reloadBikes])

  const setSelectedBikeId = (id: number) => {
    setSelectedBikeIdState(id)
    localStorage.setItem(STORAGE_KEY, String(id))
  }

  const selectedBike =
    bikes.find((b) => b.id === selectedBikeId) ?? bikes[0] ?? null

  return (
    <BikeContext.Provider
      value={{
        bikes,
        selectedBikeId: selectedBike?.id ?? null,
        selectedBike,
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
