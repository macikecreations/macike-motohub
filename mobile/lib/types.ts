export type UsageType = 'PERSONAL' | 'BUSINESS' | 'MIXED'
export type ExpenseCategory =
  | 'FUEL'
  | 'REPAIR'
  | 'SERVICING'
  | 'INSURANCE'
  | 'PARKING'
  | 'FINE'
  | 'OTHER'
export type DeliveryPlatform = 'SAVITOK' | 'BOLT'
export type DeliveryRateCategory =
  | 'STANDARD'
  | 'OVERNIGHT'
  | 'RECOVERY'
  | 'ECONOMY'
  | 'SWYFT_7KM'

export interface User {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
}

export interface FuelRange {
  status: 'ok' | 'unknown'
  message: string | null
  fuel_level_liters: string | null
  tank_capacity_liters: string | null
  percent_full: number | null
  liters_to_full: string | null
}

export interface Bike {
  id: number
  name: string
  odometer_current: string
  last_trip_odo_end: string | null
  suggested_odo_start: string | null
  fuel_tank_total_liters: string | null
  fuel_level_liters: string | null
  fuel_range: FuelRange
  delivery_vehicle_type: string
}

export interface Trip {
  id: number
  fare_amount: string | null
}

export interface Expense {
  id: number
  fuel_liters: string | null
}

export interface Dashboard {
  distance_km_total: string
  expense_total: string
  delivery_trip_earnings: string
  delivery_savitok_earnings: string
  delivery_bolt_earnings: string
  trips_today_count: number
  km_today: string
  delivery_earnings_today: string
  fuel_range: FuelRange
}

export interface ActivityItem {
  type: string
  at: string
  summary: string
  detail: string
  amount: string | null
}

export interface Paginated<T> {
  results: T[]
}

export interface DeliveryRatePreview {
  fare_kes: string
  tier_label: string
  breakdown: string
}
