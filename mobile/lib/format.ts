const KES = new Intl.NumberFormat('en-KE', {
  style: 'currency',
  currency: 'KES',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

export function fmtKes(v: string | number | null | undefined) {
  if (v == null || v === '') return '—'
  return KES.format(Number(v))
}

export function fmtNum(v: string | number | null | undefined, digits = 1) {
  if (v == null || v === '') return '—'
  return Number(v).toFixed(digits)
}

export function fmtLiters(v: string | number | null | undefined) {
  if (v == null || v === '') return '—'
  return `${Number(v).toFixed(2)} L`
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
