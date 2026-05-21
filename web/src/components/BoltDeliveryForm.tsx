import { useEffect, useState } from 'react'
import { fmtKes } from '../utils/format'

export type BoltDeliveryRow = {
  id: string
  km: string
  fare: string
  from: string
  to: string
}

let boltRowId = 0
function newBoltRow(): BoltDeliveryRow {
  return { id: `b-${++boltRowId}`, km: '', fare: '', from: '', to: '' }
}

export function useBoltDeliveries(
  odoStart: string,
  onOdoStartChange: (v: string) => void,
  outingOdoEnd: string,
  onOutingOdoEndChange: (v: string) => void,
  backToBase: boolean,
  onBackToBaseChange: (v: boolean) => void,
  notes: string,
  onNotesChange: (v: string) => void,
) {
  const [rows, setRows] = useState<BoltDeliveryRow[]>([newBoltRow()])
  const [returnKm, setReturnKm] = useState('')
  const [outingOdoEndManual, setOutingOdoEndManual] = useState(false)

  const filledRows = rows.filter((r) => {
    const km = Number(r.km)
    const fare = Number(r.fare)
    return Number.isFinite(km) && km > 0 && Number.isFinite(fare) && fare > 0
  })

  const totalPay = filledRows.reduce((sum, r) => sum + Number(r.fare), 0)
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

  function updateRow(id: string, patch: Partial<BoltDeliveryRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  function addRow() {
    if (rows.length >= 3) return
    setRows((prev) => [...prev, newBoltRow()])
  }

  function removeRow(id: string) {
    if (rows.length <= 1) return
    setRows((prev) => prev.filter((r) => r.id !== id))
  }

  function resetRows() {
    boltRowId = 0
    setRows([newBoltRow()])
    setReturnKm('')
    setOutingOdoEndManual(false)
  }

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

  const ui = (
    <fieldset className="fieldset rate-card-fieldset">
      <legend>Bolt Food deliveries</legend>
      <p className="muted field-hint">
        Paste the <strong>KES amount shown in the Bolt app</strong> for each order
        (base + distance + time + tips). Pay is not calculated automatically. Up to
        3 orders per outing. Week for Bolt is Mon 00:00 – Sun 23:59 (same as Bolt
        payouts).
      </p>

      <label>
        Odometer at start (km)
        <input
          type="number"
          step="0.1"
          value={odoStart}
          onChange={(e) => onOdoStartChange(e.target.value)}
          required
        />
      </label>

      <div className="delivery-rows">
        {rows.map((row, index) => (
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
              Earned (KES) — from Bolt app
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={row.fare}
                onChange={(e) => updateRow(row.id, { fare: e.target.value })}
                required={index === 0}
                placeholder="e.g. 250"
              />
            </label>
            <label>
              Delivery distance (km)
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={row.km}
                onChange={(e) => updateRow(row.id, { km: e.target.value })}
                required={index === 0}
                placeholder="Route km"
              />
            </label>
            <label>
              From (optional)
              <input
                value={row.from}
                onChange={(e) => updateRow(row.id, { from: e.target.value })}
              />
            </label>
            <label>
              To (optional)
              <input
                value={row.to}
                onChange={(e) => updateRow(row.id, { to: e.target.value })}
              />
            </label>
          </div>
        ))}
      </div>

      {rows.length < 3 && (
        <button type="button" className="btn-ghost" onClick={addRow}>
          + Add another order ({rows.length}/3)
        </button>
      )}

      {filledRows.length > 0 && (
        <div className="delivery-total-pay route-distance-badge">
          <strong>Total pasted pay: {fmtKes(totalPay)}</strong>
          <p className="muted field-hint">
            {filledRows.length} order{filledRows.length > 1 ? 's' : ''} ·{' '}
            {deliveryKmSum.toFixed(2)} km logged
          </p>
        </div>
      )}

      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={backToBase}
          onChange={(e) => onBackToBaseChange(e.target.checked)}
        />
        <span>Returned to base after deliveries (odometer / fuel only)</span>
      </label>

      {backToBase && (
        <>
          <label>
            Return to base (km) — not paid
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
              Prefilled from last order when possible. Same trip as the order — not
              added to pasted Bolt pay.
            </span>
          </label>
          <label>
            Odometer after return (optional)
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
                  : undefined
              }
            />
          </label>
        </>
      )}

      <label>
        Notes
        <input value={notes} onChange={(e) => onNotesChange(e.target.value)} />
      </label>
    </fieldset>
  )

  return {
    filledRows,
    totalPay,
    deliveryKmSum,
    returnKm,
    unpaidReturnKm,
    resetRows,
    ui,
  }
}
