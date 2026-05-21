import { useCallback, useEffect, useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native'
import { api, CURRENCY, DELIVERY_CATEGORIES } from '@/lib/api'
import { useBikes } from '@/lib/bikes'
import type {
  DeliveryPlatform,
  DeliveryRateCategory,
  Trip,
} from '@/lib/types'
import { fmtKes, suggestedOdoStart } from '@/lib/format'
import { colors, spacing } from '@/lib/theme'
import {
  Button,
  Card,
  ErrorText,
  Input,
  Label,
  Muted,
  SuccessText,
} from '@/components/ui'

type LogMode = 'delivery' | 'fuel'

type DeliveryRow = { id: string; km: string; from: string; to: string; fare: string }

let rowSeq = 0
function newRow(): DeliveryRow {
  return { id: `r-${++rowSeq}`, km: '', from: '', to: '', fare: '' }
}

function nowLocalDatetime() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

export default function LogScreen() {
  const { selectedBike, reloadBikes } = useBikes()
  const [mode, setMode] = useState<LogMode>('delivery')
  const [platform, setPlatform] = useState<DeliveryPlatform>('SAVITOK')
  const [category, setCategory] =
    useState<DeliveryRateCategory>('STANDARD')
  const [startedAt] = useState(nowLocalDatetime())
  const [odoStart, setOdoStart] = useState('')
  const [backToBase, setBackToBase] = useState(false)
  const [returnKm, setReturnKm] = useState('')
  const [rows, setRows] = useState<DeliveryRow[]>([newRow()])
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const [expAmount, setExpAmount] = useState('')
  const [fuelLiters, setFuelLiters] = useState('')
  const [fullTank, setFullTank] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (selectedBike && !odoStart) {
      setOdoStart(suggestedOdoStart(selectedBike))
    }
  }, [selectedBike?.id])

  const fetchPreview = useCallback(
    async (row: DeliveryRow) => {
      if (!selectedBike || platform !== 'SAVITOK') return
      const km = Number(row.km)
      if (!Number.isFinite(km) || km <= 0) {
        setPreviews((p) => ({ ...p, [row.id]: '' }))
        return
      }
      try {
        const p = await api.deliveryRatePreview({
          bike: selectedBike.id,
          distance_km: km,
          category,
          at: new Date(startedAt).toISOString(),
        })
        setPreviews((prev) => ({
          ...prev,
          [row.id]: `${fmtKes(p.fare_kes)} · ${p.tier_label}`,
        }))
      } catch {
        setPreviews((prev) => ({ ...prev, [row.id]: '' }))
      }
    },
    [selectedBike, platform, category, startedAt],
  )

  useEffect(() => {
    if (platform !== 'SAVITOK') return
    for (const row of rows) void fetchPreview(row)
  }, [rows, platform, category, fetchPreview])

  async function submitDelivery() {
    if (!selectedBike) {
      setError('Add a bike first.')
      return
    }
    const bike = await api.getBike(selectedBike.id)
    const startOdo = odoStart.trim() || suggestedOdoStart(bike)
    const filled = rows.filter((r) => Number(r.km) > 0)
    const isBolt = platform === 'BOLT'

    if (filled.length === 0) {
      setError(isBolt ? 'Add at least one Bolt order (km + fare).' : 'Add km for a delivery.')
      return
    }
    if (isBolt && filled.some((r) => !Number(r.fare))) {
      setError('Each Bolt order needs fare (KES).')
      return
    }

    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const isoStart = new Date(startedAt).toISOString()
      const isoEnd = isoStart
      let currentOdo = Number(startOdo)
      let paySum = 0
      const total = filled.length

      for (let i = 0; i < total; i++) {
        const row = filled[i]
        const deliveryKm = Number(row.km)
        let returnKmLeg = 0
        if (backToBase) {
          const fromField = Number(returnKm)
          returnKmLeg =
            Number.isFinite(fromField) && fromField > 0 ? fromField : deliveryKm
        }
        const tripEnd = currentOdo + deliveryKm + returnKmLeg
        const body: Record<string, unknown> = {
          bike: bike.id,
          started_at: isoStart,
          ended_at: isoEnd,
          usage_type: 'BUSINESS',
          delivery_platform: platform,
          odo_start: currentOdo.toFixed(1),
          odo_end: tripEnd.toFixed(1),
          back_to_base: returnKmLeg > 0,
          delivery_km: deliveryKm.toFixed(2),
          location_from: row.from.trim(),
          location_to: row.to.trim(),
          notes: [
            `${isBolt ? 'Bolt' : 'Savitok'} order ${i + 1}/${total}`,
            returnKmLeg > 0 ? `return ${returnKmLeg.toFixed(2)} km` : '',
          ]
            .filter(Boolean)
            .join(' · '),
          platform_fee: '0',
        }
        if (isBolt) {
          body.fare_amount = Number(row.fare).toFixed(2)
        } else {
          body.delivery_category = category
        }
        const created = await api.createTrip(body)
        if (created.fare_amount) paySum += Number(created.fare_amount)
        currentOdo = tripEnd
      }

      await reloadBikes()
      setRows([newRow()])
      setReturnKm('')
      setOdoStart(suggestedOdoStart(await api.getBike(bike.id)))
      setSuccess(`${total} order(s) logged — ${fmtKes(paySum)} total.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to log')
    } finally {
      setBusy(false)
    }
  }

  async function submitFuel() {
    if (!selectedBike) {
      setError('Add a bike first.')
      return
    }
    if (!expAmount.trim()) {
      setError('Enter amount paid.')
      return
    }
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const body: Record<string, unknown> = {
        bike: selectedBike.id,
        category: 'FUEL',
        amount: expAmount,
        currency: CURRENCY,
        spent_at: new Date().toISOString(),
        usage_type: 'BUSINESS',
        description: 'Fuel (mobile)',
        is_full_tank: fullTank,
      }
      if (!fullTank && fuelLiters.trim()) {
        body.fuel_liters = fuelLiters
      }
      const created = await api.createExpense(body)
      await reloadBikes()
      setExpAmount('')
      setFuelLiters('')
      setFullTank(false)
      setSuccess(
        fullTank && created.fuel_liters
          ? `Topped up ${created.fuel_liters} L to full.`
          : 'Fuel expense logged.',
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to log')
    } finally {
      setBusy(false)
    }
  }

  if (!selectedBike) {
    return (
      <ScrollView contentContainerStyle={styles.pad}>
        <Muted>Add a bike under the Bikes tab first.</Muted>
      </ScrollView>
    )
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.pad}>
        <View style={styles.tabs}>
          <Pressable
            style={[styles.tab, mode === 'delivery' && styles.tabOn]}
            onPress={() => setMode('delivery')}
          >
            <Text style={mode === 'delivery' ? styles.tabOnText : styles.tabText}>
              Delivery
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, mode === 'fuel' && styles.tabOn]}
            onPress={() => setMode('fuel')}
          >
            <Text style={mode === 'fuel' ? styles.tabOnText : styles.tabText}>
              Fuel
            </Text>
          </Pressable>
        </View>

        <ErrorText message={error} />
        <SuccessText message={success} />

        {mode === 'delivery' ? (
          <>
            <View style={styles.platformRow}>
              {(['SAVITOK', 'BOLT'] as const).map((p) => (
                <Pressable
                  key={p}
                  style={[styles.chip, platform === p && styles.chipOn]}
                  onPress={() => setPlatform(p)}
                >
                  <Text style={platform === p ? styles.chipOnText : styles.chipText}>
                    {p}
                  </Text>
                </Pressable>
              ))}
            </View>
            {platform === 'SAVITOK' && (
              <Card>
                <Text style={styles.cardTitle}>Rate category</Text>
                {DELIVERY_CATEGORIES.map((c) => (
                  <Pressable
                    key={c.value}
                    style={[
                      styles.catRow,
                      category === c.value && styles.catOn,
                    ]}
                    onPress={() => setCategory(c.value)}
                  >
                    <Text>{c.label}</Text>
                  </Pressable>
                ))}
              </Card>
            )}
            <Label
              children="Odometer at start (km)"
              input={
                <Input
                  value={odoStart}
                  onChangeText={setOdoStart}
                  keyboardType="decimal-pad"
                />
              }
            />
            {rows.map((row, idx) => (
              <Card key={row.id}>
                <Text style={styles.cardTitle}>Order {idx + 1}</Text>
                <Label
                  children="Distance (km)"
                  input={
                    <Input
                      value={row.km}
                      onChangeText={(t) =>
                        setRows((rs) =>
                          rs.map((r) =>
                            r.id === row.id ? { ...r, km: t } : r,
                          ),
                        )
                      }
                      keyboardType="decimal-pad"
                    />
                  }
                />
                {platform === 'BOLT' && (
                  <Label
                    children="Earned (KES)"
                    input={
                      <Input
                        value={row.fare}
                        onChangeText={(t) =>
                          setRows((rs) =>
                            rs.map((r) =>
                              r.id === row.id ? { ...r, fare: t } : r,
                            ),
                          )
                        }
                        keyboardType="decimal-pad"
                      />
                    }
                  />
                )}
                {platform === 'SAVITOK' && previews[row.id] ? (
                  <Text style={styles.preview}>{previews[row.id]}</Text>
                ) : null}
                <Label
                  children="From (optional)"
                  input={
                    <Input
                      value={row.from}
                      onChangeText={(t) =>
                        setRows((rs) =>
                          rs.map((r) =>
                            r.id === row.id ? { ...r, from: t } : r,
                          ),
                        )
                      }
                    />
                  }
                />
                <Label
                  children="To (optional)"
                  input={
                    <Input
                      value={row.to}
                      onChangeText={(t) =>
                        setRows((rs) =>
                          rs.map((r) =>
                            r.id === row.id ? { ...r, to: t } : r,
                          ),
                        )
                      }
                    />
                  }
                />
              </Card>
            ))}
            <Button
              title="Add another order"
              variant="ghost"
              onPress={() => setRows((r) => [...r, newRow()])}
            />
            <View style={styles.switchRow}>
              <Text>Return to base (unpaid)</Text>
              <Switch value={backToBase} onValueChange={setBackToBase} />
            </View>
            {backToBase && (
              <Label
                children="Return distance (km)"
                input={
                  <Input
                    value={returnKm}
                    onChangeText={setReturnKm}
                    keyboardType="decimal-pad"
                    placeholder="Often same as last order km"
                  />
                }
              />
            )}
            <Button
              title={busy ? 'Saving…' : 'Log delivery'}
              onPress={submitDelivery}
              disabled={busy}
            />
          </>
        ) : (
          <>
            <Label
              children="Amount paid (KES)"
              input={
                <Input
                  value={expAmount}
                  onChangeText={setExpAmount}
                  keyboardType="decimal-pad"
                />
              }
            />
            <View style={styles.switchRow}>
              <Text>Top up to full tank</Text>
              <Switch value={fullTank} onValueChange={setFullTank} />
            </View>
            {!fullTank && (
              <Label
                children="Liters (optional)"
                input={
                  <Input
                    value={fuelLiters}
                    onChangeText={setFuelLiters}
                    keyboardType="decimal-pad"
                  />
                }
              />
            )}
            <Button
              title={busy ? 'Saving…' : 'Log fuel'}
              onPress={submitFuel}
              disabled={busy}
            />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: spacing.md, paddingBottom: 40 },
  tabs: { flexDirection: 'row', marginBottom: spacing.md, gap: spacing.sm },
  tab: {
    flex: 1,
    padding: spacing.sm,
    borderRadius: 8,
    backgroundColor: colors.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabOn: { backgroundColor: colors.accentDim, borderColor: colors.accent },
  tabText: { color: colors.muted, fontWeight: '600' },
  tabOnText: { color: colors.accent, fontWeight: '700' },
  platformRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    flex: 1,
    padding: spacing.sm,
    borderRadius: 8,
    backgroundColor: colors.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  chipText: { fontWeight: '600', color: colors.muted },
  chipOnText: { fontWeight: '700', color: colors.accent },
  cardTitle: { fontWeight: '700', marginBottom: spacing.sm, color: colors.text },
  catRow: { paddingVertical: 8 },
  catOn: { backgroundColor: colors.accentDim, borderRadius: 6, paddingHorizontal: 8 },
  preview: { color: colors.accent, fontWeight: '600', marginBottom: spacing.sm },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: spacing.md,
  },
})
