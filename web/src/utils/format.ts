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
