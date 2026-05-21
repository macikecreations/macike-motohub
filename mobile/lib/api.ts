import AsyncStorage from '@react-native-async-storage/async-storage'
import { getApiBaseUrl } from './config'
import { parseApiError } from './errors'
import type { DeliveryRatePreview } from './rateCard'
import type {
  ActivityItem,
  Bike,
  Dashboard,
  DailyDistance,
  Expense,
  ExpenseCategory,
  IncomeEntry,
  Paginated,
  Trip,
  DeliveryRateCategory,
  UsageType,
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

function nginxRoutingHint(body: string): string | null {
  if (
    body.includes('DisallowedHost') ||
    body.includes('motohub.macike.space') && body.includes('ALLOWED_HOSTS') ||
    body.includes('/var/www/sme_erp')
  ) {
    return (
      'The server is routing motohub.macike.space to the wrong app (sme_erp). ' +
      'On the VPS run: cd /var/www/macike-motohub && bash deploy/fix-nginx-routing.sh'
    )
  }
  return null
}

function wrapFetchError(e: unknown, url: string): Error {
  if (e instanceof TypeError) {
    return new Error(
      `Cannot reach ${url}. Check phone internet and Wi‑Fi. ` +
        'If the website also fails in Chrome, the VPS needs nginx/SSL fixed ' +
        '(run deploy/fix-nginx-routing.sh).',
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
    const raw = await res.text().catch(() => '')
    const routing = nginxRoutingHint(raw)
    if (routing) throw new Error(routing)
    let detail = ''
    try {
      const err = JSON.parse(raw) as { detail?: string }
      detail = err.detail || ''
    } catch {
      /* not JSON */
    }
    throw new Error(detail || `Sign in failed (${res.status})`)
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
  updateBike: (id: number, body: Record<string, unknown>) =>
    request<Bike>(`/bikes/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  dashboard: (bikeId: number, year: number, month: number) =>
    request<Dashboard>(
      `/dashboard/?bike=${bikeId}&year=${year}&month=${month}`,
    ),
  activity: (bikeId: number, limit = 15) =>
    request<{ results: ActivityItem[] }>(
      `/activity/?bike=${bikeId}&limit=${limit}`,
    ),
  getBike: (id: number) => request<Bike>(`/bikes/${id}/`),
  trips: (bikeId: number) =>
    request<Paginated<Trip>>(`/trips/?bike=${bikeId}`),
  expenses: (bikeId: number) =>
    request<Paginated<Expense>>(`/expenses/?bike=${bikeId}`),
  income: (bikeId: number) =>
    request<Paginated<IncomeEntry>>(`/income/?bike=${bikeId}`),
  createTrip: (body: Record<string, unknown>) =>
    request<Trip>('/trips/', { method: 'POST', body: JSON.stringify(body) }),
  createExpense: (body: Record<string, unknown>) =>
    request<Expense>('/expenses/', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  createIncome: (body: Record<string, unknown>) =>
    request('/income/', { method: 'POST', body: JSON.stringify(body) }),
  deleteTrip: (id: number) =>
    request<void>(`/trips/${id}/`, { method: 'DELETE' }),
  deleteExpense: (id: number) =>
    request<void>(`/expenses/${id}/`, { method: 'DELETE' }),
  deleteIncome: (id: number) =>
    request<void>(`/income/${id}/`, { method: 'DELETE' }),
  dailyKm: (bikeId: number) =>
    request<Paginated<DailyDistance>>(`/daily-km/?bike=${bikeId}`),
  createDailyKm: (body: Record<string, unknown>) =>
    request('/daily-km/', { method: 'POST', body: JSON.stringify(body) }),
  deleteDailyKm: (id: number) =>
    request<void>(`/daily-km/${id}/`, { method: 'DELETE' }),
  geocodeSearch: (q: string) =>
    request<{ results: { label: string; lat: string; lng: string }[] }>(
      `/geocode/?q=${encodeURIComponent(q)}`,
    ),
  geocodeReverse: (lat: number, lng: number) =>
    request<{ results: { label: string; lat: string; lng: string }[] }>(
      `/geocode/?lat=${lat}&lng=${lng}`,
    ),
  routeDistance: (fromLat: number, fromLng: number, toLat: number, toLng: number) =>
    request<{ distance_km: string; geometry: [number, number][] }>(
      `/route-distance/?from_lat=${fromLat}&from_lng=${fromLng}&to_lat=${toLat}&to_lng=${toLng}`,
    ),
  deliveryRatePreview: (params: {
    bike: number
    distance_km: number
    category?: DeliveryRateCategory
    back_to_base?: boolean
    at?: string
  }) => {
    const q = new URLSearchParams({
      bike: String(params.bike),
      distance_km: String(params.distance_km),
      category: params.category ?? 'STANDARD',
      back_to_base: params.back_to_base ? 'true' : 'false',
    })
    if (params.at) q.set('at', params.at)
    return request<DeliveryRatePreview>(`/delivery-rate/?${q}`)
  },
}

export const CURRENCY = 'KES'

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'FUEL', label: 'Fuel' },
  { value: 'REPAIR', label: 'Repair' },
  { value: 'SERVICING', label: 'Servicing' },
  { value: 'INSURANCE', label: 'Insurance' },
  { value: 'PARKING', label: 'Parking' },
  { value: 'FINE', label: 'Fine' },
  { value: 'OTHER', label: 'Other' },
]

export const USAGE_TYPES: { value: UsageType; label: string }[] = [
  { value: 'PERSONAL', label: 'Personal' },
  { value: 'BUSINESS', label: 'Business' },
  { value: 'MIXED', label: 'Mixed' },
]
