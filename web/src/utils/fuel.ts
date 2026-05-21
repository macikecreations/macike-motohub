import type { Bike, Dashboard } from '../api/types'

export interface FuelRangeDisplay {
  status: 'ok' | 'unknown'
  message: string | null
  levelLiters: number | null
  tankLiters: number | null
  percentFull: number | null
  kmplNormal: number | null
  kmplHard: number | null
  kmplEco: number | null
  kmNormal: number | null
  kmLow: number | null
  kmHigh: number | null
  loggedKmpl: number | null
  litersToFull: number | null
}

function num(v: string | number | null | undefined): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

type FuelRangePayload = Bike['fuel_range'] | Dashboard['fuel_range']

export function fuelRangeFromPayload(fr: FuelRangePayload): FuelRangeDisplay {
  return {
    status: fr.status,
    message: fr.message,
    levelLiters: num(fr.fuel_level_liters),
    tankLiters: num(fr.tank_capacity_liters),
    percentFull: fr.percent_full,
    kmplNormal: num(fr.kmpl_normal),
    kmplHard: num(fr.kmpl_hard),
    kmplEco: num(fr.kmpl_eco),
    kmNormal: num(fr.estimated_km_normal),
    kmLow: num(fr.estimated_km_low),
    kmHigh: num(fr.estimated_km_high),
    loggedKmpl: num(fr.logged_kmpl),
    litersToFull: num(fr.liters_to_full),
  }
}

export function fuelRangeFromBike(bike: Bike): FuelRangeDisplay {
  return fuelRangeFromPayload(bike.fuel_range)
}

/** Preview tank level after riding `plannedKm` (not saved until trip is logged). */
export function fuelRangeAfterPlannedKm(
  fuel: FuelRangeDisplay,
  plannedKm: number,
): FuelRangeDisplay {
  if (fuel.status !== 'ok' || plannedKm <= 0) return fuel
  const kmpl = fuel.kmplNormal
  const level = fuel.levelLiters
  const tank = fuel.tankLiters
  if (kmpl == null || level == null) return fuel

  const litersUsed = plannedKm / kmpl
  const newLevel = Math.max(0, level - litersUsed)
  const percentFull =
    tank != null && tank > 0
      ? Math.min(100, Math.round((newLevel / tank) * 100))
      : fuel.percentFull
  const kmNormal = newLevel * kmpl
  const kmLow = fuel.kmplHard != null ? newLevel * fuel.kmplHard : fuel.kmLow
  const kmHigh = fuel.kmplEco != null ? newLevel * fuel.kmplEco : fuel.kmHigh

  return {
    ...fuel,
    levelLiters: newLevel,
    percentFull,
    kmNormal,
    kmLow,
    kmHigh,
    litersToFull:
      tank != null ? Math.max(0, tank - newLevel) : fuel.litersToFull,
  }
}
