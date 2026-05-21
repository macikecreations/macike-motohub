import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { DailyDistance, Expense, IncomeEntry, Trip } from '../api/types'
import { useBikes } from '../context/BikeContext'
import { fmtKes, fmtNum } from '../utils/format'

export function HistoryPage() {
  const { selectedBike } = useBikes()
  const [daily, setDaily] = useState<DailyDistance[]>([])
  const [trips, setTrips] = useState<Trip[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [income, setIncome] = useState<IncomeEntry[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function load() {
    if (!selectedBike) return
    setLoading(true)
    setError('')
    try {
      const [d, t, e, i] = await Promise.all([
        api.dailyKm(selectedBike.id),
        api.trips(selectedBike.id),
        api.expenses(selectedBike.id),
        api.income(selectedBike.id),
      ])
      setDaily(d.results)
      setTrips(t.results)
      setExpenses(e.results)
      setIncome(i.results)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [selectedBike?.id])

  if (!selectedBike) {
    return (
      <div className="empty-state">
        <h2>Select or add a bike</h2>
      </div>
    )
  }

  return (
    <div className="page">
      <h1>History</h1>
      <p className="muted">{selectedBike.name} — delete mistaken entries here.</p>
      {error && <p className="form-error">{error}</p>}
      {loading && <p className="muted">Loading…</p>}

      <section className="panel history-section">
        <h2>Daily km</h2>
        {daily.length === 0 ? (
          <p className="muted">No daily km logs yet.</p>
        ) : (
          <ul className="history-list">
            {daily.map((d) => (
              <li key={d.id}>
                <div>
                  <strong>{fmtNum(d.distance_km)} km</strong>
                  <span className="muted">
                    {' '}
                    · {d.log_date} · {d.usage_type}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-danger-sm"
                  onClick={() =>
                    api.deleteDailyKm(d.id).then(load).catch(setErrorMsg)
                  }
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel history-section">
        <h2>Trips</h2>
        {trips.length === 0 ? (
          <p className="muted">No trips yet.</p>
        ) : (
          <ul className="history-list">
            {trips.map((t) => (
              <li key={t.id}>
                <div>
                  <strong>{fmtNum(t.distance_km)} km</strong>
                  {(t.location_from || t.location_to) && (
                    <span className="muted">
                      {' '}
                      · {t.location_from || '…'} → {t.location_to || '…'}
                    </span>
                  )}
                  {t.trip_income_net != null && (
                    <span className="muted"> · {fmtKes(t.trip_income_net)}</span>
                  )}
                  <span className="muted">
                    {' '}
                    · {new Date(t.started_at).toLocaleString()}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-danger-sm"
                  onClick={() =>
                    api.deleteTrip(t.id).then(load).catch(setErrorMsg)
                  }
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel history-section">
        <h2>Expenses</h2>
        {expenses.length === 0 ? (
          <p className="muted">No expenses yet.</p>
        ) : (
          <ul className="history-list">
            {expenses.map((e) => (
              <li key={e.id}>
                <div>
                  <strong>{e.category}</strong>
                  {e.is_full_tank && (
                    <span className="badge badge-ok">Top-up to full</span>
                  )}
                  <span className="muted">
                    {' '}
                    · {fmtKes(e.amount)} · {new Date(e.spent_at).toLocaleString()}
                  </span>
                  {e.fuel_liters && (
                    <span className="muted"> · {fmtNum(e.fuel_liters, 2)} L</span>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-danger-sm"
                  onClick={() =>
                    api.deleteExpense(e.id).then(load).catch(setErrorMsg)
                  }
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel history-section">
        <h2>Income</h2>
        {income.length === 0 ? (
          <p className="muted">No income yet.</p>
        ) : (
          <ul className="history-list">
            {income.map((i) => (
              <li key={i.id}>
                <div>
                  <strong>{fmtKes(i.net_income)}</strong>
                  <span className="muted">
                    {' '}
                    · {new Date(i.earned_at).toLocaleString()}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-danger-sm"
                  onClick={() =>
                    api.deleteIncome(i.id).then(load).catch(setErrorMsg)
                  }
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )

  function setErrorMsg(err: unknown) {
    setError(err instanceof Error ? err.message : 'Delete failed')
  }
}
