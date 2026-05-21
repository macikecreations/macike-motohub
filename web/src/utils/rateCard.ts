import type { DeliveryRateCategory } from '../api/types'

export const DELIVERY_CATEGORIES: {
  value: DeliveryRateCategory
  label: string
}[] = [
  { value: 'STANDARD', label: 'Standard (by distance)' },
  { value: 'OVERNIGHT', label: 'Overnight (auto 00:00–09:59)' },
  { value: 'RECOVERY', label: 'Recovery' },
  { value: 'ECONOMY', label: 'Economy' },
  { value: 'SWYFT_7KM', label: 'Swyft 7 km' },
]

export interface DeliveryRatePreview {
  fare_kes: string
  billing_distance_km: string
  trip_distance_km: string
  back_to_base: boolean
  category: DeliveryRateCategory
  high_volume: boolean
  tier_label: string
  breakdown: string
  weekly_orders_before: number
  weekly_orders_including_this: number
}

export function tripDistanceKm(
  odoStart: string,
  odoEnd: string,
  manualTotal: number | null,
): number | null {
  if (odoStart && odoEnd) {
    const d = Number(odoEnd) - Number(odoStart)
    if (Number.isFinite(d) && d > 0) return d
  }
  return manualTotal
}
