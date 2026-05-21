import { Text, StyleSheet } from 'react-native'
import { Card } from '@/components/ui'
import type { FuelRange } from '@/lib/types'
import { fmtLiters, fmtNum } from '@/lib/format'
import { colors } from '@/lib/theme'

export function FuelRangeCard({ fuel }: { fuel: FuelRange }) {
  if (fuel.status === 'unknown') {
    return (
      <Card>
        <Text style={styles.title}>Fuel range</Text>
        <Text style={styles.muted}>{fuel.message ?? 'Set tank size and fuel level on the bike.'}</Text>
      </Card>
    )
  }
  return (
    <Card>
      <Text style={styles.title}>Fuel range</Text>
      {fuel.percent_full != null && (
        <Text style={styles.value}>{fuel.percent_full}% full</Text>
      )}
      {fuel.fuel_level_liters != null && fuel.tank_capacity_liters != null && (
        <Text style={styles.muted}>
          {fmtLiters(fuel.fuel_level_liters)} / {fmtLiters(fuel.tank_capacity_liters)}
        </Text>
      )}
      {fuel.estimated_km_normal && (
        <Text style={styles.muted}>~{fmtNum(fuel.estimated_km_normal)} km (normal)</Text>
      )}
      {fuel.liters_to_full && Number(fuel.liters_to_full) > 0 && (
        <Text style={styles.muted}>Top-up to full: {fmtLiters(fuel.liters_to_full)}</Text>
      )}
    </Card>
  )
}

const styles = StyleSheet.create({
  title: { fontWeight: '700', fontSize: 15, color: colors.text, marginBottom: 4 },
  value: { fontSize: 18, fontWeight: '700', color: colors.accent },
  muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
})
