export type UsageType = 'PERSONAL' | 'BUSINESS' | 'MIXED'

export type ExpenseCategory =
  | 'FUEL'
  | 'REPAIR'
  | 'SERVICING'
  | 'INSURANCE'
  | 'PARKING'
  | 'FINE'
  | 'OTHER'

export type ServiceStatus = 'ok' | 'near' | 'due' | 'past' | 'unknown'

export type DeliveryVehicleType = 'MOTORBIKE' | 'CYCLIST'

export type DeliveryPlatform = 'SAVITOK' | 'BOLT'

export type DeliveryRateCategory =
  | 'STANDARD'
  | 'OVERNIGHT'
  | 'RECOVERY'
  | 'ECONOMY'
  | 'SWYFT_7KM'

export interface FuelRange {
  status: 'ok' | 'unknown'
  message: string | null
  fuel_level_liters: string | null
  tank_capacity_liters: string | null
  percent_full: number | null
  kmpl_normal: string | null
  kmpl_hard: string | null
  kmpl_eco: string | null
  estimated_km_normal: string | null
  estimated_km_low: string | null
  estimated_km_high: string | null
  logged_kmpl: string | null
  liters_to_full: string | null
}

export interface User {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
  is_staff: boolean
}

export interface Bike {
  id: number
  name: string
  odometer_current: string
  last_trip_odo_end: string | null
  last_daily_odo_end: string | null
  suggested_odo_start: string | null
  service_interval_km: number | null
  service_alert_before_km: number | null
  last_service_odometer: string | null
  last_service_date: string | null
  next_service_due_date: string | null
  fuel_tank_main_liters: string | null
  fuel_tank_reserve_liters: string | null
  fuel_tank_total_liters: string | null
  fuel_level_liters: string | null
  fuel_kmpl_normal: string | null
  fuel_kmpl_hard: string | null
  fuel_kmpl_eco: string | null
  fuel_range: FuelRange
  delivery_vehicle_type: DeliveryVehicleType
  service_status: ServiceStatus
  km_until_service: string | null
  km_since_service: string | null
  km_overdue: string | null
  next_service_odometer: string | null
  service_progress_percent: number | null
  service_alert_km: number | null
  created_at: string
  updated_at: string
}

export interface Trip {
  id: number
  bike: number
  started_at: string
  ended_at: string
  odo_start: string
  odo_end: string
  distance_km: string
  usage_type: UsageType
  business_percent: number | null
  notes: string
  location_from: string
  location_to: string
  from_lat: string | null
  from_lng: string | null
  to_lat: string | null
  to_lng: string | null
  fare_amount: string | null
  platform_fee: string | null
  delivery_platform: DeliveryPlatform
  delivery_category: DeliveryRateCategory
  back_to_base: boolean
  billing_distance_km: string | null
  trip_income_net: string | null
  rate_card_breakdown: string | null
}

export interface Expense {
  id: number
  bike: number
  category: ExpenseCategory
  amount: string
  currency: string
  spent_at: string
  usage_type: UsageType
  fuel_liters: string | null
  is_full_tank: boolean
  description: string
}

export interface IncomeEntry {
  id: number
  bike: number
  earned_at: string
  gross_fare: string
  platform_fee: string
  net_income: string
  source_note: string
}

export interface DailyDistance {
  id: number
  bike: number
  log_date: string
  distance_km: string
  usage_type: UsageType
  business_percent: number | null
  odometer_end: string | null
  notes: string
}

export interface DashboardChartDay {
  date: string
  label: string
  trips: number
  business_trips: number
  km: string
  earnings: string
}

export interface Dashboard {
  period: { year: number; month: number }
  bike_id: number
  distance_km_total: string
  distance_km_from_trips: string
  distance_km_from_daily_logs: string
  distance_km_business_allocated: string
  distance_km_personal_allocated: string
  expense_total: string
  expense_business_allocated: string
  expense_personal_allocated: string
  fuel_spend_total: string
  fuel_liters_total: string
  fuel_efficiency_kmpl: string | null
  fuel_cost_per_liter: string | null
  fuel_range: FuelRange
  delivery_weekly_orders: number
  delivery_pay_tier: string
  delivery_trip_earnings: string
  delivery_trip_count: number
  delivery_savitok_earnings: string
  delivery_bolt_earnings: string
  delivery_savitok_count: number
  delivery_bolt_count: number
  income_gross_total: string
  income_net_total: string
  platform_fees_total: string
  business_profit: string
  cost_per_km: string | null
  cost_per_km_business_allocated: string | null
  next_service: {
    status: ServiceStatus
    km_until_due: string | null
    km_overdue: string | null
    km_since_service: string | null
    next_odometer: string | null
    interval_km: number | null
    alert_before_km: number | null
    progress_percent: number | null
    due_date: string | null
    message: string | null
  }
  utilization_trip_days: number
  utilization_daily_log_days: number
  utilization_rate: number
  trips_today_count: number
  business_trips_today_count: number
  km_today: string
  delivery_earnings_today: string
  chart_days: DashboardChartDay[]
}

export interface ActivityItem {
  type: 'trip' | 'expense' | 'income' | 'daily_km'
  id: number
  at: string
  summary: string
  detail: string
  amount: string | null
  currency?: string
}

export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}
