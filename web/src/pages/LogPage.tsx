import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TripLocationPicker } from '../components/TripLocationPicker'
import { api, CURRENCY, EXPENSE_CATEGORIES, USAGE_TYPES } from '../api/client'
import type {
  Bike,
  DeliveryPlatform,
  DeliveryRateCategory,
  Expense,
  ExpenseCategory,
  Trip,
  UsageType,
} from '../api/types'
import { useBoltDeliveries } from '../components/BoltDeliveryForm'
import { useBusinessDeliveries } from '../components/BusinessDeliveryForm'
import { FuelRangeCard } from '../components/FuelRangeCard'
import { useBikes } from '../context/BikeContext'
import {
  fuelRangeAfterPlannedKm,
  fuelRangeFromBike,
} from '../utils/fuel'
import {
  MOMBASA_FUEL_KES_PER_L,
  suggestFuelCostKes,
  topUpLitersToFull,
} from '../utils/fuelPrice'
import { fmtKes, fmtLiters } from '../utils/format'
import type { MapPlace } from '../utils/maps'
import { coordForApi } from '../utils/maps'

function hasCoords(p: MapPlace | null) {
  return p != null && (p.lat !== 0 || p.lng !== 0)
}

/**
 * Best odometer reading “right now” for this bike: highest of synced bike
 * odometer, last trip end, or last end-of-shift daily km.
 */
function currentOdometerKm(bike: Bike): string {
  const raw =
    bike.suggested_odo_start ??
    bike.last_trip_odo_end ??
    bike.odometer_current
  return Number(raw).toFixed(1)
}

/** Trip / day start uses the same chain as current odometer. */
function suggestedOdoStart(bike: Bike): string {
  return currentOdometerKm(bike)
}

const DAILY_USAGE: { value: UsageType; label: string }[] = [
  { value: 'PERSONAL', label: 'Personal' },
  { value: 'BUSINESS', label: 'Business' },
]

type Tab = 'trip' | 'daily' | 'expense' | 'income'
type TripDistanceMode = 'manual' | 'map'

function tripLegTotalKm(legKm: string, roundTrip: boolean): number | null {
  const leg = Number(legKm)
  if (!Number.isFinite(leg) || leg <= 0) return null
  return roundTrip ? leg * 2 : leg
}

function todayLocalDate() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

function nowLocalDatetime() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

export function LogPage() {
  const navigate = useNavigate()
  const { selectedBike, reloadBikes } = useBikes()

  if (!selectedBike) {
    return (
      <div className="empty-state">
        <h2>Add a bike first</h2>
        <button type="button" className="btn-primary" onClick={() => navigate('/bikes')}>
          Go to bikes
        </button>
      </div>
    )
  }

  return (
    <LogPageForm selectedBike={selectedBike} reloadBikes={reloadBikes} />
  )
}

function LogPageForm({
  selectedBike,
  reloadBikes,
}: {
  selectedBike: Bike
  reloadBikes: () => Promise<void>
}) {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('trip')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  const [startedAt, setStartedAt] = useState(nowLocalDatetime())
  const [endedAt, setEndedAt] = useState(nowLocalDatetime())
  const [odoStart, setOdoStart] = useState('')
  const [odoEnd, setOdoEnd] = useState('')
  const [tripUsage, setTripUsage] = useState<UsageType>('PERSONAL')
  const [tripBizPct, setTripBizPct] = useState('50')
  const [tripNotes, setTripNotes] = useState('')
  const [tripDistanceMode, setTripDistanceMode] =
    useState<TripDistanceMode>('manual')
  const [manualFrom, setManualFrom] = useState('')
  const [manualTo, setManualTo] = useState('')
  const [legDistanceKm, setLegDistanceKm] = useState('')
  const [roundTrip, setRoundTrip] = useState(false)
  const [tripFrom, setTripFrom] = useState<MapPlace | null>(null)
  const [tripTo, setTripTo] = useState<MapPlace | null>(null)
  const [tripHasIncome, setTripHasIncome] = useState(false)
  const [tripFare, setTripFare] = useState('')
  const [tripPlatformFee, setTripPlatformFee] = useState('0')
  const [tripDeliveryCategory, setTripDeliveryCategory] =
    useState<DeliveryRateCategory>('STANDARD')
  const [businessPlatform, setBusinessPlatform] =
    useState<DeliveryPlatform>('SAVITOK')
  const [backToBase, setBackToBase] = useState(false)
  const [outingOdoEnd, setOutingOdoEnd] = useState('')
  const [mapDistanceKm, setMapDistanceKm] = useState<number | null>(null)

  const manualTripTotalKm = tripLegTotalKm(legDistanceKm, roundTrip)
  const isBusinessTrip = tripUsage === 'BUSINESS'

  const [expCategory, setExpCategory] = useState<ExpenseCategory>('FUEL')
  const [expAmount, setExpAmount] = useState('')
  const [expSpentAt, setExpSpentAt] = useState(nowLocalDatetime())
  const [expUsage, setExpUsage] = useState<UsageType>('PERSONAL')
  const [expBizPct, setExpBizPct] = useState('50')
  const [expDesc, setExpDesc] = useState('')
  const [expOdo, setExpOdo] = useState('')
  const [fuelLiters, setFuelLiters] = useState('')
  const [fullTank, setFullTank] = useState(false)

  const [grossFare, setGrossFare] = useState('')
  const [platformFee, setPlatformFee] = useState('0')
  const [earnedAt, setEarnedAt] = useState(nowLocalDatetime())
  const [incomeNote, setIncomeNote] = useState('')

  const [dailyDate, setDailyDate] = useState(todayLocalDate())
  const [dailyKm, setDailyKm] = useState('')
  const [dailyUsage, setDailyUsage] = useState<UsageType>('PERSONAL')
  const [dailyDayStart, setDailyDayStart] = useState('')
  const [dailyOdoEnd, setDailyOdoEnd] = useState('')
  const [dailyKmFromOdo, setDailyKmFromOdo] = useState(true)
  const [dailyNotes, setDailyNotes] = useState('')

  const tankTotal = selectedBike?.fuel_tank_total_liters
  const tankCapNum = tankTotal ? Number(tankTotal) : null
  const fuelLevelNum =
    selectedBike?.fuel_level_liters != null
      ? Number(selectedBike.fuel_level_liters)
      : 0
  const fullTankTopUpLiters =
    fullTank && tankCapNum != null && tankCapNum > 0
      ? topUpLitersToFull(tankCapNum, fuelLevelNum)
      : null
  const suggestedFuelSpend =
    fullTankTopUpLiters != null && fullTankTopUpLiters > 0
      ? suggestFuelCostKes(fullTankTopUpLiters)
      : fuelLiters.trim() && expCategory === 'FUEL'
        ? suggestFuelCostKes(Number(fuelLiters))
        : null

  const handleRouteDistance = useCallback(
    (km: number | null, _loading: boolean) => {
      if (tripDistanceMode !== 'map') return
      setMapDistanceKm(km)
      if (km != null && selectedBike) {
        const start = Number(odoStart.trim() || suggestedOdoStart(selectedBike))
        if (!odoStart.trim()) setOdoStart(start.toFixed(1))
        setOdoEnd((start + km).toFixed(1))
      }
    },
    [selectedBike, tripDistanceMode, odoStart],
  )

  function applyManualDistanceToOdo() {
    const total = manualTripTotalKm
    if (total == null) return
    const start = Number(odoStart)
    if (!Number.isFinite(start)) return
    setOdoEnd((start + total).toFixed(1))
  }

  const loadTripOdometer = useCallback(async (bikeId: number) => {
    const fresh = await api.getBike(bikeId)
    setOdoStart(suggestedOdoStart(fresh))
    setOdoEnd('')
    setOutingOdoEnd('')
    setMapDistanceKm(null)
    setManualFrom('')
    setManualTo('')
    setLegDistanceKm('')
    setRoundTrip(false)
    setTripFrom(null)
    setTripTo(null)
    setBackToBase(false)
  }, [])

  const loadDailyForm = useCallback(async (bikeId: number) => {
    const fresh = await api.getBike(bikeId)
    setDailyDayStart(suggestedOdoStart(fresh))
    setDailyOdoEnd('')
    setDailyKm('')
    setDailyKmFromOdo(true)
  }, [])

  const loadExpenseOdometer = useCallback(async (bikeId: number) => {
    const fresh = await api.getBike(bikeId)
    setExpOdo(currentOdometerKm(fresh))
  }, [])

  useEffect(() => {
    if (tab !== 'trip' || !selectedBike?.id) return
    loadTripOdometer(selectedBike.id).catch((e) =>
      setError(e instanceof Error ? e.message : 'Could not load odometer'),
    )
  }, [tab, selectedBike?.id, loadTripOdometer])

  useEffect(() => {
    if (tab !== 'daily' || !selectedBike?.id) return
    loadDailyForm(selectedBike.id).catch((e) =>
      setError(e instanceof Error ? e.message : 'Could not load odometer'),
    )
  }, [tab, selectedBike?.id, loadDailyForm])

  useEffect(() => {
    if (tab !== 'expense' || !selectedBike?.id) return
    loadExpenseOdometer(selectedBike.id).catch((e) =>
      setError(e instanceof Error ? e.message : 'Could not load odometer'),
    )
  }, [tab, selectedBike?.id, loadExpenseOdometer])

  useEffect(() => {
    if (tab !== 'daily' || !dailyDayStart || !dailyOdoEnd || !dailyKmFromOdo) return
    const start = Number(dailyDayStart)
    const end = Number(dailyOdoEnd)
    if (!Number.isFinite(start) || !Number.isFinite(end)) return
    if (end < start) {
      setDailyKm('')
      return
    }
    const km = end - start
    setDailyKm(km > 0 ? km.toFixed(2) : '0')
  }, [dailyOdoEnd, dailyDayStart, dailyKmFromOdo, tab])

  const businessDeliveries = useBusinessDeliveries(
    selectedBike,
    startedAt,
    odoStart,
    setOdoStart,
    outingOdoEnd,
    setOutingOdoEnd,
    tripDeliveryCategory,
    setTripDeliveryCategory,
    backToBase,
    setBackToBase,
    tripNotes,
    setTripNotes,
  )

  const boltDeliveries = useBoltDeliveries(
    odoStart,
    setOdoStart,
    outingOdoEnd,
    setOutingOdoEnd,
    backToBase,
    setBackToBase,
    tripNotes,
    setTripNotes,
  )

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const bike = selectedBike
    if (!bike) return
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      if (tab === 'trip') {
        const freshBike = await api.getBike(bike.id)
        const isoStart = new Date(startedAt).toISOString()
        const isoEnd = new Date(endedAt).toISOString()

        if (isBusinessTrip) {
          const startOdo = odoStart.trim() || suggestedOdoStart(freshBike)
          const isBolt = businessPlatform === 'BOLT'
          const { filledRows, returnKm: returnKmField } = isBolt
            ? boltDeliveries
            : businessDeliveries

          if (!startOdo) {
            setError('Enter odometer at start of outing.')
            return
          }
          if (filledRows.length === 0) {
            setError(
              isBolt
                ? 'Add at least one Bolt order with km and earned KES.'
                : 'Add at least one delivery with distance (km).',
            )
            return
          }

          let currentOdo = Number(startOdo)
          const total = filledRows.length
          let paySum = 0

          for (let i = 0; i < total; i++) {
            const row = filledRows[i]
            const deliveryKm = Number(row.km)
            let returnKmLeg = 0
            if (backToBase) {
              if (i === total - 1 && outingOdoEnd.trim()) {
                const dashEnd = Number(outingOdoEnd)
                if (Number.isFinite(dashEnd) && dashEnd > currentOdo) {
                  returnKmLeg = dashEnd - currentOdo - deliveryKm
                }
              }
              if (returnKmLeg <= 0) {
                const fromField = Number(returnKmField)
                returnKmLeg =
                  Number.isFinite(fromField) && fromField > 0
                    ? fromField
                    : deliveryKm
              }
            }
            const tripEnd = currentOdo + deliveryKm + returnKmLeg

            const noteParts = [
              `${isBolt ? 'Bolt' : 'Savitok'} order ${i + 1}/${total}`,
              returnKmLeg > 0 ? `return ${returnKmLeg.toFixed(2)} km` : '',
              tripNotes.trim(),
            ].filter(Boolean)

            const body: Record<string, unknown> = {
              bike: bike.id,
              started_at: isoStart,
              ended_at: isoEnd,
              usage_type: 'BUSINESS',
              delivery_platform: businessPlatform,
              odo_start: currentOdo.toFixed(1),
              odo_end: tripEnd.toFixed(1),
              back_to_base: returnKmLeg > 0,
              delivery_km: deliveryKm.toFixed(2),
              location_from: row.from.trim(),
              location_to: row.to.trim(),
              notes: noteParts.join(' · '),
              platform_fee: '0',
            }

            if (isBolt) {
              body.fare_amount = Number(
                (row as { fare: string }).fare,
              ).toFixed(2)
            } else {
              body.delivery_category = tripDeliveryCategory
            }

            const created = (await api.createTrip(body)) as Trip
            if (created.fare_amount) paySum += Number(created.fare_amount)
            currentOdo = tripEnd
          }

          await reloadBikes()
          await loadTripOdometer(bike.id)
          if (isBolt) {
            boltDeliveries.resetRows()
          } else {
            businessDeliveries.resetRows()
          }
          setOutingOdoEnd('')
          setSuccess(
            `${total} ${isBolt ? 'Bolt' : 'Savitok'} deliver${total > 1 ? 'ies' : 'y'} logged — ${fmtKes(paySum)} total.`,
          )
        } else {
          const startOdo = odoStart.trim() || suggestedOdoStart(freshBike)
          const tripBody: Record<string, unknown> = {
            bike: bike.id,
            started_at: isoStart,
            ended_at: isoEnd,
            usage_type: tripUsage,
            notes: tripNotes,
          }
          if (tripDistanceMode === 'manual') {
            tripBody.location_from = manualFrom.trim()
            tripBody.location_to = manualTo.trim()
            const total = manualTripTotalKm
            if (total != null) {
              const leg = Number(legDistanceKm)
              const noteParts: string[] = []
              if (roundTrip) {
                noteParts.push(
                  `Round trip: ${leg.toFixed(2)} km one-way × 2 = ${total.toFixed(2)} km`,
                )
              } else if (leg > 0) {
                noteParts.push(`Leg distance: ${leg.toFixed(2)} km`)
              }
              if (noteParts.length) {
                const extra = noteParts.join('. ')
                tripBody.notes = tripNotes.trim()
                  ? `${tripNotes.trim()} | ${extra}`
                  : extra
              }
            }
          } else {
            tripBody.location_from = tripFrom?.label ?? ''
            tripBody.location_to = tripTo?.label ?? ''
            if (hasCoords(tripFrom)) {
              tripBody.from_lat = coordForApi(tripFrom!.lat)
              tripBody.from_lng = coordForApi(tripFrom!.lng)
            }
            if (hasCoords(tripTo)) {
              tripBody.to_lat = coordForApi(tripTo!.lat)
              tripBody.to_lng = coordForApi(tripTo!.lng)
            }
            if (mapDistanceKm != null) {
              tripBody.map_distance_km = mapDistanceKm.toFixed(2)
            }
          }
          if (tripUsage === 'MIXED') {
            tripBody.business_percent = Number(tripBizPct)
          }
          if (tripHasIncome && tripFare.trim()) {
            tripBody.fare_amount = tripFare.trim()
            tripBody.platform_fee = tripPlatformFee.trim() || '0'
          }
          if (!startOdo || !odoEnd.trim()) {
            setError('Enter start and end odometer for this trip.')
            return
          }
          tripBody.odo_start = startOdo
          tripBody.odo_end = odoEnd.trim()
          await api.createTrip(tripBody)
          await reloadBikes()
          await loadTripOdometer(bike.id)
          setTripFrom(null)
          setTripTo(null)
          const odoDelta = Number(odoEnd.trim()) - Number(startOdo)
          setSuccess(
            tripDistanceMode === 'map' && mapDistanceKm != null
              ? `Trip logged (${mapDistanceKm.toFixed(2)} km via map).`
              : roundTrip && manualTripTotalKm != null
                ? `Trip logged (${manualTripTotalKm.toFixed(2)} km round trip, ${odoDelta.toFixed(1)} km on odometer).`
                : `Trip logged (${odoDelta.toFixed(1)} km on odometer).`,
          )
        }
      } else if (tab === 'daily') {
        if (!dailyOdoEnd) {
          setError('Enter end-of-shift odometer reading.')
          return
        }
        const startNum = Number(dailyDayStart)
        const endNum = Number(dailyOdoEnd)
        if (!Number.isFinite(endNum) || endNum < startNum) {
          setError(
            'End odometer must be at or above the start of day reading.',
          )
          return
        }
        const kmNum = dailyKmFromOdo ? endNum - startNum : Number(dailyKm)
        if (!Number.isFinite(kmNum) || kmNum < 0.01) {
          setError('Total km for the day must be at least 0.01.')
          return
        }
        await api.createDailyKm({
          bike: bike.id,
          log_date: dailyDate,
          distance_km: kmNum.toFixed(2),
          usage_type: dailyUsage,
          odometer_end: dailyOdoEnd,
          notes: dailyNotes,
        })
        await reloadBikes()
        await loadDailyForm(bike.id)
        setSuccess(
          "End-of-shift daily km saved. Tomorrow's trips will start from this odometer reading.",
        )
      } else if (tab === 'expense') {
        const body: Record<string, unknown> = {
          bike: bike.id,
          category: expCategory,
          amount: expAmount,
          currency: CURRENCY,
          spent_at: new Date(expSpentAt).toISOString(),
          usage_type: expUsage,
          business_percent: expUsage === 'MIXED' ? Number(expBizPct) : null,
          description: expDesc,
          odometer_at_expense: expOdo || null,
        }
        if (expCategory === 'FUEL') {
          body.is_full_tank = fullTank
          if (!fullTank) {
            body.fuel_liters = fuelLiters
          }
        }
        const created = (await api.createExpense(body)) as Expense
        await loadExpenseOdometer(bike.id)
        setSuccess(
          expCategory === 'SERVICING'
            ? 'Expense logged. Service baseline updated.'
            : fullTank && created.fuel_liters
              ? `Topped up ${fmtLiters(created.fuel_liters)} to full (${fmtLiters(tankTotal)} tank).`
              : 'Expense logged.',
        )
      } else {
        await api.createIncome({
          bike: bike.id,
          earned_at: new Date(earnedAt).toISOString(),
          gross_fare: grossFare,
          platform_fee: platformFee || '0',
          source_note: incomeNote,
        })
        setSuccess('Income logged.')
      }
      if (tab !== 'trip') {
        await reloadBikes()
      }
      setTimeout(() => navigate('/'), 1200)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`page ${tab === 'trip' ? 'log-trip' : 'narrow'}`}>
      <h1>Log</h1>
      <p className="muted">Recording for {selectedBike.name}</p>

      <div className="tab-bar">
        {(['trip', 'daily', 'expense', 'income'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            className={tab === t ? 'tab active' : 'tab'}
            onClick={() => {
              setTab(t)
              if (t === 'trip' && selectedBike?.id) {
                loadTripOdometer(selectedBike.id)
                  .then(() => businessDeliveries.resetRows())
                  .catch(console.error)
              }
              if (t === 'daily' && selectedBike?.id) {
                loadDailyForm(selectedBike.id).catch(console.error)
              }
            }}
          >
            {t === 'trip'
              ? 'Trip'
              : t === 'daily'
                ? 'Daily km'
                : t === 'expense'
                  ? 'Expense'
                  : 'Income'}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="form-stack panel">
        {tab === 'trip' && (
          <>
            <label>
              Started
              <input
                type="datetime-local"
                value={startedAt}
                onChange={(e) => setStartedAt(e.target.value)}
                required
              />
            </label>
            <label>
              Ended
              <input
                type="datetime-local"
                value={endedAt}
                onChange={(e) => setEndedAt(e.target.value)}
                required
              />
            </label>
            <label>
              Usage
              <select
                value={tripUsage}
                onChange={(e) => setTripUsage(e.target.value as UsageType)}
              >
                {USAGE_TYPES.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </label>
            {tripUsage === 'MIXED' && (
              <label>
                Business %
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={tripBizPct}
                  onChange={(e) => setTripBizPct(e.target.value)}
                />
              </label>
            )}

            <p className="muted field-hint">
              Start odometer for today:{' '}
              <strong>
                {Number(
                  selectedBike.suggested_odo_start ?? selectedBike.odometer_current,
                ).toFixed(1)}{' '}
                km
              </strong>
              {selectedBike.last_daily_odo_end != null && (
                <>
                  {' '}
                  (last daily end{' '}
                  {Number(selectedBike.last_daily_odo_end).toFixed(1)} km)
                </>
              )}
            </p>

            {isBusinessTrip ? (
              <>
                <div
                  className="trip-mode-bar platform-picker"
                  role="tablist"
                  aria-label="Delivery platform"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={businessPlatform === 'SAVITOK'}
                    className={
                      businessPlatform === 'SAVITOK' ? 'tab active' : 'tab'
                    }
                    onClick={() => setBusinessPlatform('SAVITOK')}
                  >
                    Savitok (auto pay)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={businessPlatform === 'BOLT'}
                    className={
                      businessPlatform === 'BOLT' ? 'tab active' : 'tab'
                    }
                    onClick={() => setBusinessPlatform('BOLT')}
                  >
                    Bolt (paste KES)
                  </button>
                </div>
                {businessPlatform === 'SAVITOK'
                  ? businessDeliveries.ui
                  : boltDeliveries.ui}
                {(businessPlatform === 'SAVITOK'
                  ? businessDeliveries.deliveryKmSum
                  : boltDeliveries.deliveryKmSum) +
                  (businessPlatform === 'SAVITOK'
                    ? businessDeliveries.unpaidReturnKm
                    : boltDeliveries.unpaidReturnKm) >
                  0 && (
                  <div className="log-fuel-preview">
                    <FuelRangeCard
                      bikeId={selectedBike.id}
                      subtitle="Estimate after this outing (updates when you save)"
                      fuel={fuelRangeAfterPlannedKm(
                        fuelRangeFromBike(selectedBike),
                        (businessPlatform === 'SAVITOK'
                          ? businessDeliveries
                          : boltDeliveries
                        ).deliveryKmSum +
                          (businessPlatform === 'SAVITOK'
                            ? businessDeliveries
                            : boltDeliveries
                          ).unpaidReturnKm,
                      )}
                    />
                  </div>
                )}
              </>
            ) : (
              <>
            <div className="trip-mode-bar" role="tablist" aria-label="Trip distance entry">
              <button
                type="button"
                role="tab"
                aria-selected={tripDistanceMode === 'manual'}
                className={tripDistanceMode === 'manual' ? 'tab active' : 'tab'}
                onClick={() => setTripDistanceMode('manual')}
              >
                Type in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tripDistanceMode === 'map'}
                className={tripDistanceMode === 'map' ? 'tab active' : 'tab'}
                onClick={() => setTripDistanceMode('map')}
              >
                Map route
              </button>
            </div>

            {tripDistanceMode === 'manual' ? (
              <fieldset className="fieldset">
                <legend>Route (type in)</legend>
                <p className="muted field-hint">
                  Personal trip: type where you went, optional one-way distance, and
                  round trip (×2) for odometer only — not used for Savitok pay.
                </p>
                <label>
                  From
                  <input
                    value={manualFrom}
                    onChange={(e) => setManualFrom(e.target.value)}
                    placeholder="e.g. Westlands"
                  />
                </label>
                <label>
                  To
                  <input
                    value={manualTo}
                    onChange={(e) => setManualTo(e.target.value)}
                    placeholder="e.g. CBD"
                  />
                </label>
                <label>
                  Distance one way (km)
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={legDistanceKm}
                    onChange={(e) => setLegDistanceKm(e.target.value)}
                    placeholder="Optional — leg before return"
                  />
                </label>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={roundTrip}
                    onChange={(e) => setRoundTrip(e.target.checked)}
                  />
                  <span>Round trip (there and back)</span>
                </label>
                {roundTrip && manualTripTotalKm != null && (
                  <p className="route-distance-badge">
                    Round trip:{' '}
                    <strong>{Number(legDistanceKm).toFixed(2)} km</strong> one-way × 2
                    = <strong>{manualTripTotalKm.toFixed(2)} km</strong> total
                  </p>
                )}
                {!roundTrip && manualTripTotalKm != null && (
                  <p className="muted field-hint">
                    One-way distance: <strong>{manualTripTotalKm.toFixed(2)} km</strong>
                  </p>
                )}
                {manualTripTotalKm != null && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={applyManualDistanceToOdo}
                    disabled={!odoStart.trim()}
                  >
                    Apply {manualTripTotalKm.toFixed(2)} km to odometer end
                  </button>
                )}
              </fieldset>
            ) : (
              <TripLocationPicker
                from={tripFrom}
                to={tripTo}
                onFromChange={setTripFrom}
                onToChange={setTripTo}
                onRouteDistance={handleRouteDistance}
              />
            )}

            <div className="form-row">
              <label>
                Odo start (km)
                <input
                  type="number"
                  step="0.1"
                  value={odoStart}
                  onChange={(e) => setOdoStart(e.target.value)}
                  placeholder={suggestedOdoStart(selectedBike)}
                  required
                />
              </label>
              <label>
                Odo end (km)
                <input
                  type="number"
                  step="0.1"
                  value={odoEnd}
                  onChange={(e) => setOdoEnd(e.target.value)}
                  required
                />
              </label>
            </div>
            {tripDistanceMode === 'map' && mapDistanceKm != null && (
              <p className="muted field-hint">
                Map driving route: {mapDistanceKm.toFixed(2)} km (updates odometer end
                only in Map route mode).
              </p>
            )}
            {tripDistanceMode === 'manual' &&
              odoStart &&
              odoEnd &&
              Number(odoEnd) >= Number(odoStart) && (
                <p className="muted field-hint">
                  Odometer distance this trip:{' '}
                  <strong>
                    {(Number(odoEnd) - Number(odoStart)).toFixed(1)} km
                  </strong>
                  {manualTripTotalKm != null &&
                    Math.abs(Number(odoEnd) - Number(odoStart) - manualTripTotalKm) >
                      0.5 && (
                      <span>
                        {' '}
                        (typed leg
                        {roundTrip ? ' round-trip' : ''} total was{' '}
                        {manualTripTotalKm.toFixed(2)} km)
                      </span>
                    )}
                </p>
              )}

            <fieldset className="fieldset">
              <legend>Trip income (optional)</legend>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={tripHasIncome}
                  onChange={(e) => setTripHasIncome(e.target.checked)}
                />
                <span>I earned money on this trip</span>
              </label>
              {tripHasIncome && (
                <>
                  <label>
                    Fare / amount ({CURRENCY})
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={tripFare}
                      onChange={(e) => setTripFare(e.target.value)}
                      required={tripHasIncome}
                    />
                  </label>
                  <label>
                    Platform fee ({CURRENCY})
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={tripPlatformFee}
                      onChange={(e) => setTripPlatformFee(e.target.value)}
                    />
                  </label>
                </>
              )}
            </fieldset>

            <label>
              Notes
              <input value={tripNotes} onChange={(e) => setTripNotes(e.target.value)} />
            </label>
              </>
            )}
          </>
        )}

        {tab === 'daily' && (
          <>
            <p className="muted field-hint">
              Log at the <strong>end of your day or shift</strong> (usually at night).
              Read your <strong>dashboard odometer</strong> — total km for the day is
              calculated for you. The next morning, new trips start from that reading.
            </p>
            {dailyDayStart && (
              <p className="muted field-hint">
                Odometer at start of this day:{' '}
                <strong>{Number(dailyDayStart).toFixed(1)} km</strong>
              </p>
            )}
            <label>
              Date (day you are closing)
              <input
                type="date"
                value={dailyDate}
                onChange={(e) => setDailyDate(e.target.value)}
                required
              />
            </label>
            <label>
              End odometer at shift end (km)
              <input
                type="number"
                step="0.1"
                value={dailyOdoEnd}
                onChange={(e) => {
                  setDailyOdoEnd(e.target.value)
                  setDailyKmFromOdo(true)
                }}
                placeholder={
                  dailyDayStart
                    ? `e.g. ${(Number(dailyDayStart) + 50).toFixed(1)}`
                    : 'Reading on your dash'
                }
                required
              />
            </label>
            <label>
              Total km this day (auto)
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={dailyKm}
                onChange={(e) => {
                  setDailyKm(e.target.value)
                  setDailyKmFromOdo(false)
                }}
                readOnly={dailyKmFromOdo}
                required
              />
            </label>
            {!dailyKmFromOdo && (
              <p className="muted field-hint">
                You edited km manually.{' '}
                <button
                  type="button"
                  className="btn-ghost linkish"
                  onClick={() => setDailyKmFromOdo(true)}
                >
                  Recalculate from odometer
                </button>
              </p>
            )}
            {dailyDayStart &&
              dailyOdoEnd &&
              Number(dailyOdoEnd) < Number(dailyDayStart) && (
                <p className="form-error">End odometer cannot be below today&apos;s start.</p>
              )}
            {dailyDayStart && dailyOdoEnd && dailyKm && Number(dailyKm) > 0 && (
              <p className="muted field-hint">
                {Number(dailyDayStart).toFixed(1)} km start → {Number(dailyOdoEnd).toFixed(1)}{' '}
                km end = <strong>{Number(dailyKm).toFixed(2)} km</strong> today
              </p>
            )}
            <label>
              Usage
              <select
                value={dailyUsage}
                onChange={(e) => setDailyUsage(e.target.value as UsageType)}
              >
                {DAILY_USAGE.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Notes
              <input
                value={dailyNotes}
                onChange={(e) => setDailyNotes(e.target.value)}
                placeholder="Personal errands, family, etc."
              />
            </label>
          </>
        )}

        {tab === 'expense' && (
          <>
            <label>
              Category
              <select
                value={expCategory}
                onChange={(e) => {
                  setExpCategory(e.target.value as ExpenseCategory)
                  setFullTank(false)
                }}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Amount ({CURRENCY})
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                required
              />
            </label>
            {expCategory === 'FUEL' && (
              <>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={fullTank}
                    onChange={(e) => setFullTank(e.target.checked)}
                    disabled={!tankTotal}
                  />
                  <span>
                    Top up to full tank
                    {tankTotal
                      ? ` (${fmtLiters(tankTotal)} capacity)`
                      : ' — set tank size under Bikes → Edit'}
                  </span>
                </label>
                {fullTank && tankTotal && (
                  <div className="fuel-topup-summary panel-inset">
                    {fullTankTopUpLiters != null && fullTankTopUpLiters > 0 ? (
                      <>
                        <p>
                          In tank now:{' '}
                          <strong>{fmtLiters(selectedBike.fuel_level_liters ?? '0')}</strong>
                          {' → '}
                          full at <strong>{fmtLiters(tankTotal)}</strong>
                        </p>
                        <p>
                          Liters you bought (top-up):{' '}
                          <strong>{fmtLiters(fullTankTopUpLiters)}</strong>
                        </p>
                        <p className="muted field-hint">
                          Mombasa ~{MOMBASA_FUEL_KES_PER_L} KES/L — typical cost about{' '}
                          <strong>{fmtKes(suggestedFuelSpend ?? 0)}</strong> for this
                          top-up. Enter what you actually paid above.
                        </p>
                        {suggestedFuelSpend != null && suggestedFuelSpend > 0 && (
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() =>
                              setExpAmount(String(suggestedFuelSpend))
                            }
                          >
                            Use ~{MOMBASA_FUEL_KES_PER_L} KES/L (
                            {fmtKes(suggestedFuelSpend)})
                          </button>
                        )}
                      </>
                    ) : (
                      <p className="muted">
                        Tank looks full already. Uncheck or add a partial fill instead.
                      </p>
                    )}
                    <Link to={`/bikes/${selectedBike.id}/edit`} className="muted">
                      Change tank size
                    </Link>
                  </div>
                )}
                {!fullTank && (
                  <>
                    <label>
                      Liters bought
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={fuelLiters}
                        onChange={(e) => setFuelLiters(e.target.value)}
                        required
                      />
                    </label>
                    {fuelLiters.trim() &&
                      Number(fuelLiters) > 0 &&
                      suggestedFuelSpend != null &&
                      suggestedFuelSpend > 0 && (
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() =>
                            setExpAmount(String(suggestedFuelSpend))
                          }
                        >
                          Suggest amount ~{fmtKes(suggestedFuelSpend)} (
                          {MOMBASA_FUEL_KES_PER_L} KES/L)
                        </button>
                      )}
                  </>
                )}
              </>
            )}
            <label>
              When
              <input
                type="datetime-local"
                value={expSpentAt}
                onChange={(e) => setExpSpentAt(e.target.value)}
                required
              />
            </label>
            <label>
              Odometer at expense (km)
              <input
                type="number"
                step="0.1"
                value={expOdo}
                onChange={(e) => setExpOdo(e.target.value)}
              />
              <span className="muted field-hint">
                Filled from your latest trip / daily km / bike reading when you open
                this tab — change if your dash shows something different. Used for
                servicing history and records (fuel top-up does not move the bike
                odometer).
              </span>
            </label>
            <label>
              Usage
              <select
                value={expUsage}
                onChange={(e) => setExpUsage(e.target.value as UsageType)}
              >
                {USAGE_TYPES.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </label>
            {expUsage === 'MIXED' && (
              <label>
                Business %
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={expBizPct}
                  onChange={(e) => setExpBizPct(e.target.value)}
                />
              </label>
            )}
            <label>
              Description
              <input value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
            </label>
          </>
        )}

        {tab === 'income' && (
          <>
            <label>
              When
              <input
                type="datetime-local"
                value={earnedAt}
                onChange={(e) => setEarnedAt(e.target.value)}
                required
              />
            </label>
            <label>
              Gross fare ({CURRENCY})
              <input
                type="number"
                step="0.01"
                min="0"
                value={grossFare}
                onChange={(e) => setGrossFare(e.target.value)}
                required
              />
            </label>
            <label>
              Platform fee ({CURRENCY})
              <input
                type="number"
                step="0.01"
                min="0"
                value={platformFee}
                onChange={(e) => setPlatformFee(e.target.value)}
              />
            </label>
            <label>
              Source note
              <input
                value={incomeNote}
                onChange={(e) => setIncomeNote(e.target.value)}
                placeholder="Uber, Bolt, delivery…"
              />
            </label>
          </>
        )}

        {error && <p className="form-error">{error}</p>}
        {success && <p className="form-success">{success}</p>}
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </form>
    </div>
  )
}
