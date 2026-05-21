import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useBikes } from '../context/BikeContext'
import { fmtLiters } from '../utils/format'

export function BikesPage() {
  const { bikes, reloadBikes } = useBikes()
  const [name, setName] = useState('')
  const [odometer, setOdometer] = useState('0')
  const [interval, setInterval] = useState('')
  const [alertKm, setAlertKm] = useState('')
  const [tankMain, setTankMain] = useState('')
  const [tankReserve, setTankReserve] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api.createBike({
        name,
        odometer_current: odometer,
        service_interval_km: interval ? Number(interval) : null,
        service_alert_before_km: alertKm ? Number(alertKm) : null,
        fuel_tank_main_liters: tankMain || null,
        fuel_tank_reserve_liters: tankReserve || null,
      })
      setName('')
      setOdometer('0')
      setTankMain('')
      setTankReserve('')
      await reloadBikes()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add bike')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <h1>Your bikes</h1>
      <div className="bikes-layout">
        <form onSubmit={onSubmit} className="form-stack panel">
          <h2>Add bike</h2>
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Current odometer (km)
            <input
              type="number"
              step="0.1"
              min="0"
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
              required
            />
          </label>
          <label>
            Your service interval (km)
            <input
              type="number"
              min="100"
              value={interval}
              onChange={(e) => setInterval(e.target.value)}
              placeholder="e.g. 2200 — yours only, not a default for others"
            />
          </label>
          <label>
            Alert me when this many km remain (optional)
            <input
              type="number"
              min="50"
              value={alertKm}
              onChange={(e) => setAlertKm(e.target.value)}
              placeholder="e.g. 300"
            />
          </label>
          <div className="form-row">
            <label>
              Main tank (L)
              <input
                type="number"
                step="0.1"
                min="0.01"
                value={tankMain}
                onChange={(e) => setTankMain(e.target.value)}
                placeholder="11"
              />
            </label>
            <label>
              Reserve (L)
              <input
                type="number"
                step="0.1"
                min="0"
                value={tankReserve}
                onChange={(e) => setTankReserve(e.target.value)}
                placeholder="1.5"
              />
            </label>
          </div>
          {error && <p className="form-error">{error}</p>}
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Adding…' : 'Add bike'}
          </button>
        </form>

        <section className="panel">
          <h2>Fleet</h2>
          {bikes.length === 0 ? (
            <p className="muted">No bikes yet.</p>
          ) : (
            <ul className="bike-list">
              {bikes.map((b) => (
                <li key={b.id}>
                  <div>
                    <strong>{b.name}</strong>
                    <p className="muted">
                      {Number(b.odometer_current).toFixed(1)} km · service{' '}
                      {b.service_status.replace('_', ' ')}
                      {b.fuel_tank_total_liters != null && (
                        <>
                          {' '}
                          · tank {fmtLiters(b.fuel_tank_total_liters)}
                          {b.fuel_level_liters != null &&
                            ` (${fmtLiters(b.fuel_level_liters)} now)`}
                        </>
                      )}
                    </p>
                  </div>
                  <Link to={`/bikes/${b.id}/edit`} className="btn-ghost">
                    Edit
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
