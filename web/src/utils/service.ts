import type { Bike, Dashboard, ServiceStatus } from '../api/types'

export interface ServiceDisplay {
  status: ServiceStatus
  kmUntil: number | null
  kmOverdue: number | null
  kmSince: number | null
  nextOdometer: number | null
  intervalKm: number | null
  alertKm: number | null
  progressPercent: number
  message: string | null
}

function num(v: string | number | null | undefined): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export function computeProgressPercent(
  kmSince: number | null,
  intervalKm: number | null,
): number {
  if (kmSince == null || intervalKm == null || intervalKm <= 0) return 0
  return Math.min(100, Math.round((kmSince / intervalKm) * 100))
}

export function serviceDisplayFromBike(bike: Bike): ServiceDisplay {
  const intervalKm = bike.service_interval_km
  const kmSince = num(bike.km_since_service)
  const progress =
    bike.service_progress_percent ??
    computeProgressPercent(kmSince, intervalKm)

  return {
    status: bike.service_status,
    kmUntil: num(bike.km_until_service),
    kmOverdue: num(bike.km_overdue),
    kmSince,
    nextOdometer: num(bike.next_service_odometer),
    intervalKm,
    alertKm: bike.service_alert_km,
    progressPercent: progress,
    message:
      !intervalKm
        ? 'Set your service interval on this bike (e.g. 2200 km).'
        : bike.last_service_odometer == null
          ? 'Log a servicing expense or set last service odometer.'
          : null,
  }
}

export function serviceDisplayFromDashboard(
  ns: Dashboard['next_service'],
): ServiceDisplay {
  const intervalKm = ns.interval_km
  const kmSince = num(ns.km_since_service)
  const progress =
    ns.progress_percent ?? computeProgressPercent(kmSince, intervalKm)

  return {
    status: ns.status,
    kmUntil: num(ns.km_until_due),
    kmOverdue: num(ns.km_overdue),
    kmSince,
    nextOdometer: num(ns.next_odometer),
    intervalKm,
    alertKm: ns.alert_before_km,
    progressPercent: progress,
    message: ns.message,
  }
}
