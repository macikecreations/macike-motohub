import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { Bike, DeliveryRateCategory } from '../api/types'
import { DELIVERY_CATEGORIES, type DeliveryRatePreview } from '../utils/rateCard'
import { fmtKes } from '../utils/format'

export type DeliveryRow = {
  id: string
  km: string
  from: string
  to: string
}

type RowPreview = {
  preview: DeliveryRatePreview | null
  loading: boolean
}

let rowId = 0
function newRow(): DeliveryRow {
  return { id: `d-${++rowId}`, km: '', from: '', to: '' }
}

export function useBusinessDeliveries(
  bike: Bike,
  startedAt: string,
  odoStart: string,
  onOdoStartChange: (v: string) => void,
  outingOdoEnd: string,
  onOutingOdoEndChange: (v: string) => void,
  category: DeliveryRateCategory,
  onCategoryChange: (c: DeliveryRateCategory) => void,
  backToBase: boolean,
  onBackToBaseChange: (v: boolean) => void,
  notes: string,
  onNotesChange: (v: string) => void,
) {
  const [rows, setRows] = useState<DeliveryRow[]>([newRow()])
  const [previews, setPreviews] = useState<Record<string, RowPreview>>({})
  const [returnKm, setReturnKm] = useState('')
  const [outingOdoEndManual, setOutingOdoEndManual] = useState(false)

  const filledRows = rows.filter((r) => {
    const km = Number(r.km)
    return Number.isFinite(km) && km > 0
  })

  const totalPay = filledRows.reduce((sum, r) => {
    const p = previews[r.id]?.preview
    return sum + (p ? Number(p.fare_kes) : 0)
  }, 0)

  const deliveryKmSum = filledRows.reduce((sum, r) => sum + Number(r.km), 0)
  const lastDeliveryKm =
    filledRows.length > 0 ? Number(filledRows[filledRows.length - 1].km) : null

  function suggestReturnFromLastOrder() {
    if (
      lastDeliveryKm == null ||
      !Number.isFinite(lastDeliveryKm) ||
      lastDeliveryKm <= 0
    ) {
      return
    }
    setOutingOdoEndManual(false)
    setReturnKm(
      lastDeliveryKm % 1 === 0
        ? String(lastDeliveryKm)
        : lastDeliveryKm.toFixed(2),
    )
  }

  const startOdoNum = Number(odoStart)
  const returnKmNum = Number(returnKm)
  const unpaidReturnKm =
    backToBase && Number.isFinite(returnKmNum) && returnKmNum > 0 ? returnKmNum : 0
  const odoAfterDeliveries =
    Number.isFinite(startOdoNum) && startOdoNum > 0 && deliveryKmSum > 0
      ? startOdoNum + deliveryKmSum
      : null
  const suggestedReturnOdoEnd =
    odoAfterDeliveries != null && unpaidReturnKm > 0
      ? odoAfterDeliveries + unpaidReturnKm
      : null

  useEffect(() => {
    if (!backToBase || outingOdoEndManual) return
    if (suggestedReturnOdoEnd == null) return
    onOutingOdoEndChange(suggestedReturnOdoEnd.toFixed(1))
  }, [
    backToBase,
    suggestedReturnOdoEnd,
    outingOdoEndManual,
    onOutingOdoEndChange,
  ])

  useEffect(() => {
    if (!backToBase) {
      setReturnKm('')
      setOutingOdoEndManual(false)
      return
    }
    if (returnKm.trim()) return
    if (
      lastDeliveryKm != null &&
      Number.isFinite(lastDeliveryKm) &&
      lastDeliveryKm > 0
    ) {
      setOutingOdoEndManual(false)
      setReturnKm(
        lastDeliveryKm % 1 === 0
          ? String(lastDeliveryKm)
          : lastDeliveryKm.toFixed(2),
      )
    }
  }, [backToBase, lastDeliveryKm, returnKm])

  const fetchPreview = useCallback(
    async (row: DeliveryRow) => {
      const km = Number(row.km)
      if (!Number.isFinite(km) || km <= 0) {
        setPreviews((prev) => ({
          ...prev,
          [row.id]: { preview: null, loading: false },
        }))
        return
      }
      setPreviews((prev) => ({
        ...prev,
        [row.id]: { preview: prev[row.id]?.preview ?? null, loading: true },
      }))
      try {
        const preview = await api.deliveryRatePreview({
          bike: bike.id,
          distance_km: km,
          category,
          back_to_base: false,
          at: new Date(startedAt).toISOString(),
        })
        setPreviews((prev) => ({
          ...prev,
          [row.id]: { preview, loading: false },
        }))
      } catch {
        setPreviews((prev) => ({
          ...prev,
          [row.id]: { preview: null, loading: false },
        }))
      }
    },
    [bike.id, category, startedAt],
  )

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = []
    rows.forEach((row) => {
      timers.push(setTimeout(() => fetchPreview(row), 300))
    })
    return () => timers.forEach(clearTimeout)
  }, [rows, fetchPreview])

  function updateRow(id: string, patch: Partial<DeliveryRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  function addRow() {
    if (rows.length >= 3) return
    setRows((prev) => [...prev, newRow()])
  }

  function removeRow(id: string) {
    if (rows.length <= 1) return
    setRows((prev) => prev.filter((r) => r.id !== id))
    setPreviews((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  function resetRows() {
    rowId = 0
    setRows([newRow()])
    setPreviews({})
  }

  const ui = (
    <>
      <fieldset className="fieldset rate-card-fieldset">
        <legend>Business deliveries (Savitok)</legend>
        <p className="muted field-hint">
          Each order is paid separately by <strong>delivery distance only</strong>.
          Return to base is part of the <strong>same trip</strong> (odometer includes
          return; Savitok pay is on delivery km only). Trips between{' '}
          <strong>00:00 and 09:59</strong>{' '}
          use Overnight rates automatically. Business week for the 50-order tier is{' '}
          <strong>Mon 00:00 – Sun 23:59</strong>. Up to 3 orders per outing.
        </p>

        <label>
          Delivery type (all orders this outing)
          <select
            value={category}
            onChange={(e) =>
              onCategoryChange(e.target.value as DeliveryRateCategory)
            }
          >
            {DELIVERY_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Odometer at start of outing (km)
          <input
            type="number"
            step="0.1"
            value={odoStart}
            onChange={(e) => onOdoStartChange(e.target.value)}
            required
          />
          {odoAfterDeliveries != null && (
            <span className="muted field-hint">
              After paid deliveries odometer will be ~{odoAfterDeliveries.toFixed(1)}{' '}
              km (before any return).
            </span>
          )}
        </label>

        <div className="delivery-rows">
          {rows.map((row, index) => {
            const pv = previews[row.id]
            return (
              <div key={row.id} className="delivery-row panel-inset">
                <div className="delivery-row-head">
                  <strong>Order {index + 1}</strong>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      className="btn-ghost btn-danger-sm"
                      onClick={() => removeRow(row.id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <label>
                  From (base / pickup)
                  <input
                    value={row.from}
                    onChange={(e) => updateRow(row.id, { from: e.target.value })}
                    placeholder="Restaurant"
                  />
                </label>
                <label>
                  To (customer)
                  <input
                    value={row.to}
                    onChange={(e) => updateRow(row.id, { to: e.target.value })}
                    placeholder="Drop-off"
                  />
                </label>
                <label>
                  Delivery distance (km) — paid leg only
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={row.km}
                    onChange={(e) => updateRow(row.id, { km: e.target.value })}
                    required={index === 0}
                    placeholder="e.g. 4.5"
                  />
                </label>
                {pv?.loading && <p className="muted">Calculating pay…</p>}
                {pv?.preview && !pv.loading && (
                  <p className="route-distance-badge delivery-row-pay">
                    Pay: <strong>{fmtKes(pv.preview.fare_kes)}</strong>
                    <span className="muted"> · {pv.preview.breakdown}</span>
                  </p>
                )}
              </div>
            )
          })}
        </div>

        {rows.length < 3 && (
          <button type="button" className="btn-ghost" onClick={addRow}>
            + Add another order ({rows.length}/3)
          </button>
        )}

        {filledRows.length > 0 && (
          <div className="delivery-total-pay route-distance-badge">
            <strong>Total pay this outing: {fmtKes(totalPay)}</strong>
            <p className="muted field-hint">
              {filledRows.length} delivery
              {filledRows.length > 1 ? 'ies' : ''} · {deliveryKmSum.toFixed(2)} km
              paid distance (Savitok)
            </p>
          </div>
        )}

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={backToBase}
            onChange={(e) => onBackToBaseChange(e.target.checked)}
          />
          <span>
            Returned to base / restaurant after deliveries (not paid — records
            only)
          </span>
        </label>

        {backToBase && (
          <>
            <label>
              Return to base distance (km) — not paid
              <div className="return-km-row">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={returnKm}
                  onChange={(e) => {
                    setOutingOdoEndManual(false)
                    setReturnKm(e.target.value)
                  }}
                  placeholder="e.g. 3.5"
                />
                {lastDeliveryKm != null &&
                  Number.isFinite(lastDeliveryKm) &&
                  lastDeliveryKm > 0 && (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={suggestReturnFromLastOrder}
                    >
                      Same route — use last order (
                      {lastDeliveryKm % 1 === 0
                        ? lastDeliveryKm
                        : lastDeliveryKm.toFixed(2)}{' '}
                      km)
                    </button>
                  )}
              </div>
              <span className="muted field-hint">
                Prefilled from your last order when possible. Counts as one trip with
                return — does not change Savitok pay.
              </span>
            </label>
            <label>
              Odometer after return (optional dash reading)
              <input
                type="number"
                step="0.1"
                value={outingOdoEnd}
                onChange={(e) => {
                  setOutingOdoEndManual(true)
                  onOutingOdoEndChange(e.target.value)
                }}
                placeholder={
                  suggestedReturnOdoEnd != null
                    ? suggestedReturnOdoEnd.toFixed(1)
                    : 'After deliveries + return km'
                }
              />
            </label>
          </>
        )}

        <label>
          Notes
          <input
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Optional"
          />
        </label>
      </fieldset>
    </>
  )

  return {
    rows,
    filledRows,
    totalPay,
    deliveryKmSum,
    returnKm,
    unpaidReturnKm,
    resetRows,
    ui,
  }
}
