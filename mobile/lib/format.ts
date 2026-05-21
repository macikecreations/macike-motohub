export function fmtKes(n: string | number | null | undefined): string {
  const v = Number(n)
  if (!Number.isFinite(v)) return '—'
  return `KES ${v.toLocaleString('en-KE', { maximumFractionDigits: 0 })}`
}

export function fmtNum(n: string | number | null | undefined, digits = 1): string {
  const v = Number(n)
  if (!Number.isFinite(v)) return '—'
  return v.toFixed(digits)
}

export function suggestedOdoStart(bike: {
  suggested_odo_start: string | null
  last_trip_odo_end: string | null
  odometer_current: string
}): string {
  const raw =
    bike.suggested_odo_start ?? bike.last_trip_odo_end ?? bike.odometer_current
  return Number(raw).toFixed(1)
}
