import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { Dashboard } from '../api/types'
import { useBikes } from '../context/BikeContext'
import { fmtKes, fmtNum } from '../utils/format'

export function AccountingPage() {
  const { selectedBike } = useBikes()
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [dash, setDash] = useState<Dashboard | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!selectedBike) return
    setLoading(true)
    setError('')
    api
      .dashboard(selectedBike.id, year, month)
      .then(setDash)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [selectedBike?.id, year, month])

  if (!selectedBike) {
    return (
      <div className="empty-state">
        <h2>Select a bike</h2>
        <Link to="/bikes" className="btn-primary">
          Go to bikes
        </Link>
      </div>
    )
  }

  return (
    <div className="page">
      <h1>Accounting</h1>
      <p className="muted">
        {selectedBike.name} — {new Date(year, month - 1).toLocaleString('default', { month: 'long' })}{' '}
        {year}
      </p>

      <div className="period-picker">
        <select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {new Date(2000, i).toLocaleString('default', { month: 'long' })}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={2020}
          max={2100}
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
        />
      </div>

      {error && <p className="form-error">{error}</p>}
      {loading && <p className="muted">Loading…</p>}

      {dash && (
        <section className="stat-grid">
          <article className="stat-card highlight">
            <h3>Business profit</h3>
            <p className="stat-value">{fmtKes(dash.business_profit)}</p>
            <p className="stat-sub">
              Net income {fmtKes(dash.income_net_total)} − business costs{' '}
              {fmtKes(dash.expense_business_allocated)}
            </p>
          </article>
          <article className="stat-card">
            <h3>Delivery earned</h3>
            <p className="stat-value">{fmtKes(dash.delivery_trip_earnings)}</p>
            <p className="stat-sub">
              Savitok {fmtKes(dash.delivery_savitok_earnings)} · Bolt{' '}
              {fmtKes(dash.delivery_bolt_earnings)}
            </p>
          </article>
          <article className="stat-card">
            <h3>Total expenses</h3>
            <p className="stat-value">{fmtKes(dash.expense_total)}</p>
            <p className="stat-sub">Fuel {fmtKes(dash.fuel_spend_total)}</p>
          </article>
          <article className="stat-card">
            <h3>Distance</h3>
            <p className="stat-value">{fmtNum(dash.distance_km_total)} km</p>
            <p className="stat-sub">
              {dash.cost_per_km_business_allocated
                ? `Business cost/km ${fmtKes(dash.cost_per_km_business_allocated)}`
                : '—'}
            </p>
          </article>
          <article className="stat-card">
            <h3>Fuel efficiency</h3>
            <p className="stat-value">
              {dash.fuel_efficiency_kmpl ? `${fmtNum(dash.fuel_efficiency_kmpl, 1)} km/L` : '—'}
            </p>
            <p className="stat-sub">
              {dash.fuel_liters_total
                ? `${fmtNum(dash.fuel_liters_total, 1)} L this month`
                : 'Log fuel expenses to track'}
            </p>
          </article>
          <article className="stat-card">
            <h3>Platform fees</h3>
            <p className="stat-value">{fmtKes(dash.platform_fees_total)}</p>
            <p className="stat-sub">Gross income {fmtKes(dash.income_gross_total)}</p>
          </article>
        </section>
      )}

      <p className="muted" style={{ marginTop: '1rem' }}>
        <Link to="/">View full dashboard</Link> · <Link to="/more">More</Link>
      </p>
    </div>
  )
}
