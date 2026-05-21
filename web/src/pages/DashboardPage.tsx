import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DashboardCharts } from '../components/DashboardCharts'
import { FuelRangeCard } from '../components/FuelRangeCard'
import { ServiceCountdown } from '../components/ServiceCountdown'
import {
  IconDailyKm,
  IconExpense,
  IconFuel,
  IconIncome,
  IconTrip,
} from '../components/icons'
import { api } from '../api/client'
import type { ActivityItem, Dashboard } from '../api/types'
import { useBikes } from '../context/BikeContext'
import { fmtKes, fmtLiters, fmtNum } from '../utils/format'
import { fuelRangeFromBike, fuelRangeFromPayload } from '../utils/fuel'
import {
  serviceDisplayFromBike,
  serviceDisplayFromDashboard,
} from '../utils/service'

export function DashboardPage() {
  const { selectedBike, loading: bikesLoading, reloadBikes } = useBikes()
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [dash, setDash] = useState<Dashboard | null>(null)
  const [activity, setActivity] = useState<ActivityItem[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!selectedBike) return
    setLoading(true)
    setError('')
    Promise.all([
      reloadBikes(),
      api.dashboard(selectedBike.id, year, month),
      api.activity(selectedBike.id),
    ])
      .then(([, d, a]) => {
        setDash(d)
        setActivity(a.results)
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [selectedBike?.id, year, month, reloadBikes])

  if (bikesLoading) return <p className="muted">Loading…</p>

  if (!selectedBike) {
    return (
      <div className="empty-state">
        <h2>Add your first bike</h2>
        <p className="muted">You need at least one bike to track trips and costs.</p>
        <Link to="/bikes" className="btn-primary">
          Add a bike
        </Link>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{selectedBike.name}</h1>
          <p className="muted">
            Odometer {fmtNum(selectedBike.odometer_current)} km
            {selectedBike.fuel_level_liters != null &&
              selectedBike.fuel_tank_total_liters != null && (
                <>
                  {' '}
                  · Fuel {fmtLiters(selectedBike.fuel_level_liters)} /{' '}
                  {fmtLiters(selectedBike.fuel_tank_total_liters)}
                </>
              )}
          </p>
        </div>
        <div className="period-picker">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
          >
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
      </div>

      <div className="dashboard-range-row">
        <ServiceCountdown
          bikeId={selectedBike.id}
          service={
            dash
              ? serviceDisplayFromDashboard(dash.next_service)
              : serviceDisplayFromBike(selectedBike)
          }
        />
        <FuelRangeCard
          bikeId={selectedBike.id}
          fuel={
            dash
              ? fuelRangeFromPayload(dash.fuel_range)
              : fuelRangeFromBike(selectedBike)
          }
        />
      </div>

      {error && <p className="form-error">{error}</p>}
      {loading && <p className="muted">Loading dashboard…</p>}

      {dash && (
        <>
          {dash.delivery_pay_tier && (
            <p className="muted delivery-tier-banner">
              Savitok week (Mon–Sun): {dash.delivery_pay_tier}
            </p>
          )}

          <section className="today-summary panel">
            <h2>Today</h2>
            <div className="today-summary-grid">
              <div>
                <p className="today-summary-value">{dash.trips_today_count}</p>
                <p className="muted">Trips today</p>
              </div>
              <div>
                <p className="today-summary-value">
                  {dash.business_trips_today_count}
                </p>
                <p className="muted">Business deliveries</p>
              </div>
              <div>
                <p className="today-summary-value">{fmtNum(dash.km_today, 1)}</p>
                <p className="muted">Km today</p>
              </div>
              <div>
                <p className="today-summary-value">
                  {fmtKes(dash.delivery_earnings_today)}
                </p>
                <p className="muted">Earned today (Savitok)</p>
              </div>
            </div>
          </section>

          {dash.chart_days?.length > 0 && (
            <DashboardCharts days={dash.chart_days} />
          )}

          <section className="stat-grid">
            <article className="stat-card highlight">
              <h3>
                <IconIncome size={18} className="stat-icon" /> Delivery earned
              </h3>
              <p className="stat-value">{fmtKes(dash.delivery_trip_earnings)}</p>
              <p className="stat-sub">
                Savitok {fmtKes(dash.delivery_savitok_earnings)} (
                {dash.delivery_savitok_count}) · Bolt{' '}
                {fmtKes(dash.delivery_bolt_earnings)} ({dash.delivery_bolt_count})
              </p>
            </article>
            <article className="stat-card">
              <h3>
                <IconIncome size={18} className="stat-icon" /> Business profit
              </h3>
              <p className="stat-value">{fmtKes(dash.business_profit)}</p>
              <p className="stat-sub">
                All income {fmtKes(dash.income_net_total)} − business costs{' '}
                {fmtKes(dash.expense_business_allocated)}
              </p>
            </article>
            <article className="stat-card">
              <h3>
                <IconTrip size={18} className="stat-icon" /> Distance
              </h3>
              <p className="stat-value">{fmtNum(dash.distance_km_total)} km</p>
              <p className="stat-sub">
                Trips {fmtNum(dash.distance_km_from_trips)} km · Daily logs{' '}
                {fmtNum(dash.distance_km_from_daily_logs)} km
              </p>
            </article>
            <article className="stat-card">
              <h3>
                <IconExpense size={18} className="stat-icon" /> Expenses
              </h3>
              <p className="stat-value">{fmtKes(dash.expense_total)}</p>
              <p className="stat-sub">
                Cost/km {dash.cost_per_km ? fmtKes(dash.cost_per_km) : '—'}
              </p>
            </article>
            <article className="stat-card">
              <h3>
                <IconFuel size={18} className="stat-icon" /> Fuel
              </h3>
              <p className="stat-value">{fmtKes(dash.fuel_spend_total)}</p>
              <p className="stat-sub">
                {dash.fuel_efficiency_kmpl
                  ? `${fmtNum(dash.fuel_efficiency_kmpl, 2)} km/L`
                  : 'Log liters on fuel fills'}
                {dash.fuel_cost_per_liter &&
                  ` · ${fmtKes(dash.fuel_cost_per_liter)}/L`}
              </p>
            </article>
            <article className="stat-card">
              <h3>
                <IconDailyKm size={18} className="stat-icon" /> Days ridden
              </h3>
              <p className="stat-value">
                {dash.utilization_trip_days + dash.utilization_daily_log_days}
              </p>
              <p className="stat-sub">
                {dash.utilization_trip_days} trip days ·{' '}
                {dash.utilization_daily_log_days} daily km logs
              </p>
            </article>
            <article className="stat-card">
              <h3>Utilization</h3>
              <p className="stat-value">
                {(dash.utilization_rate * 100).toFixed(0)}%
              </p>
              <p className="stat-sub">Days with trip entries this month</p>
            </article>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Recent activity</h2>
              <Link to="/log" className="btn-ghost">
                + Log something
              </Link>
            </div>
            {activity.length === 0 ? (
              <p className="muted">No activity yet.</p>
            ) : (
              <ul className="activity-list">
                {activity.map((item) => (
                  <li key={`${item.type}-${item.id}`}>
                    <span className={`activity-type type-${item.type}`}>
                      {item.type.replace('_', ' ')}
                    </span>
                    <div className="activity-body">
                      <strong>{item.summary}</strong>
                      {item.detail && (
                        <span className="muted"> · {item.detail}</span>
                      )}
                    </div>
                    <span className="activity-meta">
                      {item.amount && fmtKes(item.amount)}
                      <time dateTime={item.at}>
                        {new Date(item.at).toLocaleDateString()}
                      </time>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
