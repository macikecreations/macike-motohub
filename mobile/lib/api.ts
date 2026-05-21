import AsyncStorage from '@react-native-async-storage/async-storage'
import { getApiBaseUrl } from './config'
import { parseApiError } from './errors'
import type {
  ActivityItem,
  Bike,
  Dashboard,
  DeliveryRateCategory,
  DeliveryRatePreview,
  Expense,
  Paginated,
  Trip,
  User,
} from './types'

const ACCESS_KEY = 'motohub_access'
const REFRESH_KEY = 'motohub_refresh'

async function getAccess(): Promise<string | null> {
  return AsyncStorage.getItem(ACCESS_KEY)
}

async function getRefresh(): Promise<string | null> {
  return AsyncStorage.getItem(REFRESH_KEY)
}

export async function setTokens(access: string, refresh: string) {
  await AsyncStorage.multiSet([
    [ACCESS_KEY, access],
    [REFRESH_KEY, refresh],
  ])
}

export async function clearTokens() {
  await AsyncStorage.multiRemove([ACCESS_KEY, REFRESH_KEY])
}

export async function isLoggedIn(): Promise<boolean> {
  return !!(await getAccess())
}

async function refreshAccess(): Promise<boolean> {
  const refresh = await getRefresh()
  if (!refresh) return false
  const res = await fetch(`${getApiBaseUrl()}/auth/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  })
  if (!res.ok) return false
  const data = (await res.json()) as { access: string }
  await AsyncStorage.setItem(ACCESS_KEY, data.access)
  return true
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  }
  const access = await getAccess()
  if (access) headers.Authorization = `Bearer ${access}`

  const res = await fetch(`${getApiBaseUrl()}${path}`, { ...options, headers })
  if (res.status === 401 && retry) {
    const ok = await refreshAccess()
    if (ok) return request<T>(path, options, false)
    await clearTokens()
    throw new Error('Session expired — sign in again')
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(parseApiError(err) || res.statusText || 'Request failed')
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

function wrapFetchError(e: unknown, url: string): Error {
  if (e instanceof TypeError) {
    return new Error(
      `Cannot reach the server at ${url}. Check phone internet, or the API may be down (try the website in Chrome).`,
    )
  }
  return e instanceof Error ? e : new Error(String(e))
}

export async function login(username: string, password: string) {
  const url = `${getApiBaseUrl()}/auth/token/`
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
  } catch (e) {
    throw wrapFetchError(e, url)
  }
  if (!res.ok) {
    if (res.status === 503 || res.status === 502) {
      throw new Error(
        'Server is temporarily unavailable. Ask admin to restart motohub-api on the VPS.',
      )
    }
    const err = (await res.json().catch(() => ({}))) as { detail?: string }
    throw new Error(err.detail || `Sign in failed (${res.status})`)
  }
  const data = (await res.json()) as { access: string; refresh: string }
  await setTokens(data.access, data.refresh)
}

export async function register(
  username: string,
  email: string,
  password: string,
) {
  await request<User>('/auth/register/', {
    method: 'POST',
    body: JSON.stringify({ username, email, password }),
  })
  await login(username, password)
}

export const api = {
  me: () => request<User>('/auth/me/'),
  bikes: () => request<Paginated<Bike>>('/bikes/'),
  createBike: (body: Record<string, unknown>) =>
    request<Bike>('/bikes/', { method: 'POST', body: JSON.stringify(body) }),
  getBike: (id: number) => request<Bike>(`/bikes/${id}/`),
  dashboard: (bikeId: number, year: number, month: number) =>
    request<Dashboard>(
      `/dashboard/?bike=${bikeId}&year=${year}&month=${month}`,
    ),
  activity: (bikeId: number, limit = 12) =>
    request<{ results: ActivityItem[] }>(
      `/activity/?bike=${bikeId}&limit=${limit}`,
    ),
  createTrip: (body: Record<string, unknown>) =>
    request<Trip>('/trips/', { method: 'POST', body: JSON.stringify(body) }),
  createExpense: (body: Record<string, unknown>) =>
    request<Expense>('/expenses/', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deliveryRatePreview: (params: {
    bike: number
    distance_km: number
    category?: DeliveryRateCategory
    at?: string
  }) => {
    const q = new URLSearchParams({
      bike: String(params.bike),
      distance_km: String(params.distance_km),
      category: params.category ?? 'STANDARD',
      back_to_base: 'false',
    })
    if (params.at) q.set('at', params.at)
    return request<DeliveryRatePreview>(`/delivery-rate/?${q}`)
  },
}

export const CURRENCY = 'KES'
export const DELIVERY_CATEGORIES: {
  value: DeliveryRateCategory
  label: string
}[] = [
  { value: 'STANDARD', label: 'Standard' },
  { value: 'OVERNIGHT', label: 'Overnight' },
  { value: 'RECOVERY', label: 'Recovery' },
  { value: 'ECONOMY', label: 'Economy' },
  { value: 'SWYFT_7KM', label: 'Swyft 7 km' },
]
