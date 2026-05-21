/** Typical petrol price in Mombasa (KES per litre) — for expense hints only. */
export const MOMBASA_FUEL_KES_PER_L = 211

export function suggestFuelCostKes(liters: number): number {
  if (!Number.isFinite(liters) || liters <= 0) return 0
  return Math.round(liters * MOMBASA_FUEL_KES_PER_L)
}

export function topUpLitersToFull(
  tankCapacity: number,
  currentLevel: number,
): number {
  if (!Number.isFinite(tankCapacity) || tankCapacity <= 0) return 0
  const current = Number.isFinite(currentLevel) ? currentLevel : 0
  return Math.max(0, tankCapacity - current)
}
