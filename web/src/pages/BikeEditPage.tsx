import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Bike } from '../api/types'
import { useBikes } from '../context/BikeContext'
import { fmtLiters } from '../utils/format'

export function BikeEditPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { reloadBikes } = useBikes()
  const bikeId = Number(id)

  const [bike, setBike] = useState<Bike | null>(null)
  const [name, setName] = useState('')
  const [odometer, setOdometer] = useState('')
  const [interval, setInterval] = useState('')
  const [alertKm, setAlertKm] = useState('')
  const [lastServiceOdo, setLastServiceOdo] = useState('')
  const [tankMain, setTankMain] = useState('')
  const [tankReserve, setTankReserve] = useState('')
  const [fuelLevel, setFuelLevel] = useState('')
  const [kmplNormal, setKmplNormal] = useState('')
  const [kmplHard, setKmplHard] = useState('')
  const [kmplEco, setKmplEco] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api
      .bikes()
      .then((data) => {
        const b = data.results.find((x) => x.id === bikeId)
        if (!b) throw new Error('Bike not found')
        setBike(b)
        setName(b.name)
        setOdometer(b.odometer_current)
        setInterval(
          b.service_interval_km != null ? String(b.service_interval_km) : '',
        )
        setAlertKm(
          b.service_alert_before_km != null
            ? String(b.service_alert_before_km)
            : '',
        )
        setLastServiceOdo(b.last_service_odometer ?? '')
        setTankMain(b.fuel_tank_main_liters ?? '')
        setTankReserve(b.fuel_tank_reserve_liters ?? '')
        setFuelLevel(b.fuel_level_liters ?? '')
        setKmplNormal(b.fuel_kmpl_normal ?? '')
        setKmplHard(b.fuel_kmpl_hard ?? '')
        setKmplEco(b.fuel_kmpl_eco ?? '')
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'))
  }, [bikeId])

  const tankTotal =
    tankMain || tankReserve
      ? (Number(tankMain) || 0) + (Number(tankReserve) || 0)
      : null

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api.updateBike(bikeId, {
        name,
        odometer_current: odometer,
        service_interval_km: interval ? Number(interval) : null,
        service_alert_before_km: alertKm ? Number(alertKm) : null,
        last_service_odometer: lastServiceOdo || null,
        fuel_tank_main_liters: tankMain ? tankMain : null,
        fuel_tank_reserve_liters: tankReserve ? tankReserve : null,
        fuel_level_liters: fuelLevel ? fuelLevel : null,
        fuel_kmpl_normal: kmplNormal ? kmplNormal : null,
        fuel_kmpl_hard: kmplHard ? kmplHard : null,
        fuel_kmpl_eco: kmplEco ? kmplEco : null,
      })
      await reloadBikes()
      navigate('/bikes')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setBusy(false)
    }
  }

  function fillTankNow() {
    if (tankTotal && tankTotal > 0) {
      setFuelLevel(String(tankTotal))
    }
  }

  if (!bike && !error) return <p className="muted">Loading bike…</p>

  return (
    <div className="page narrow">
      <p className="muted">
        <Link to="/bikes">← Back to bikes</Link>
      </p>
      <h1>Edit bike</h1>

      <form onSubmit={onSubmit} className="form-stack panel">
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
        <fieldset className="fieldset">
          <legend>Service (per this bike only)</legend>
          <label>
            Service every (km)
            <input
              type="number"
              min="100"
              value={interval}
              onChange={(e) => setInterval(e.target.value)}
              placeholder="e.g. 2200"
            />
          </label>
          <label>
            Warn when this many km remain
            <input
              type="number"
              min="50"
              value={alertKm}
              onChange={(e) => setAlertKm(e.target.value)}
              placeholder="e.g. 300 (near) · due at 50 km · past when overdue"
            />
          </label>
          <label>
            Odometer at last service (km)
            <input
              type="number"
              step="0.1"
              value={lastServiceOdo}
              onChange={(e) => setLastServiceOdo(e.target.value)}
              placeholder="Set if you haven't logged a servicing expense yet"
            />
          </label>
        </fieldset>

        <fieldset className="fieldset">
          <legend>Fuel tank (liters)</legend>
          <p className="muted field-hint">
            Example: 11 L main + 1.5 L reserve = 12.5 L full tank.
          </p>
          <div className="form-row">
            <label>
              Main tank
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
              Reserve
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
          {tankTotal != null && tankTotal > 0 && (
            <p className="tank-total">
              Full tank capacity: <strong>{fmtLiters(tankTotal)}</strong>
            </p>
          )}
        </fieldset>

        <fieldset className="fieldset">
          <legend>Fuel economy (km per liter)</legend>
          <p className="muted field-hint">
            Used to estimate km until empty. Example Honda Ace 110: ~35 hard riding,
            ~42 normal, ~55 conservative.
          </p>
          <div className="form-row form-row-3">
            <label>
              Normal
              <input
                type="number"
                step="0.1"
                min="1"
                value={kmplNormal}
                onChange={(e) => setKmplNormal(e.target.value)}
                placeholder="42"
              />
            </label>
            <label>
              Hard riding
              <input
                type="number"
                step="0.1"
                min="1"
                value={kmplHard}
                onChange={(e) => setKmplHard(e.target.value)}
                placeholder="35"
              />
            </label>
            <label>
              Eco / light
              <input
                type="number"
                step="0.1"
                min="1"
                value={kmplEco}
                onChange={(e) => setKmplEco(e.target.value)}
                placeholder="55"
              />
            </label>
          </div>
          {fuelLevel && kmplNormal && (
            <p className="muted field-hint">
              At normal: ~
              {(Number(fuelLevel) * Number(kmplNormal)).toFixed(0)} km left
              {kmplHard && kmplEco && (
                <>
                  {' '}
                  (range {(Number(fuelLevel) * Number(kmplHard)).toFixed(0)}–
                  {(Number(fuelLevel) * Number(kmplEco)).toFixed(0)} km)
                </>
              )}
            </p>
          )}
        </fieldset>

        <label>
          Fuel in tank now (liters)
          <div className="input-with-action">
            <input
              type="number"
              step="0.01"
              min="0"
              max={tankTotal ?? undefined}
              value={fuelLevel}
              onChange={(e) => setFuelLevel(e.target.value)}
              placeholder={tankTotal ? String(tankTotal) : ''}
            />
            <button
              type="button"
              className="btn-ghost"
              onClick={fillTankNow}
              disabled={!tankTotal}
            >
              Set full
            </button>
          </div>
        </label>

        {error && <p className="form-error">{error}</p>}
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </div>
  )
}
