import { parseApiError } from './errors'
import type {
  ActivityItem,
  Bike,
  Dashboard,
  Expense,
  ExpenseCategory,
  DailyDistance,
  IncomeEntry,
  Paginated,
  Trip,
  DeliveryRateCategory,
  UsageType,
  User,
} from './types'
import type { DeliveryRatePreview } from '../utils/rateCard'

const API = '/api'

function getAccess(): string | null {
  return localStorage.getItem('access')
}

function getRefresh(): string | null {
  return localStorage.getItem('refresh')
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem('access', access)
  localStorage.setItem('refresh', refresh)
}

export function clearTokens() {
  localStorage.removeItem('access')
  localStorage.removeItem('refresh')
}

export function isLoggedIn(): boolean {
  return !!getAccess()
}

async function refreshAccess(): Promise<boolean> {
  const refresh = getRefresh()
  if (!refresh) return false
  const res = await fetch(`${API}/auth/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  })
  if (!res.ok) return false
  const data = (await res.json()) as { access: string }
  localStorage.setItem('access', data.access)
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
  const access = getAccess()
  if (access) headers.Authorization = `Bearer ${access}`

  const res = await fetch(`${API}${path}`, { ...options, headers })
  if (res.status === 401 && retry) {
    const ok = await refreshAccess()
    if (ok) return request<T>(path, options, false)
    clearTokens()
    throw new Error('Session expired')
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(parseApiError(err) || res.statusText || 'Request failed')
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export async function login(username: string, password: string) {
  const res = await fetch(`${API}/auth/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { detail?: string }
    throw new Error(err.detail || 'Invalid credentials')
  }
  const data = (await res.json()) as { access: string; refresh: string }
  setTokens(data.access, data.refresh)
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
    request('/trips/', { method: 'POST', body: JSON.stringify(body) }),
  createExpense: (body: Record<string, unknown>) =>
    request('/expenses/', { method: 'POST', body: JSON.stringify(body) }),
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
