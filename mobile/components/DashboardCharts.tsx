import { View, Text, StyleSheet } from 'react-native'
import type { DashboardChartDay } from '@/lib/types'
import { fmtKes, fmtNum } from '@/lib/format'
import { colors, spacing } from '@/lib/theme'
import { Card } from '@/components/ui'

const MAX_H = 80

function maxOf(values: number[]) {
  const m = Math.max(...values, 0)
  return m > 0 ? m : 1
}

function BarChart({
  title,
  subtitle,
  days,
  getValue,
  formatValue,
  barColor,
}: {
  title: string
  subtitle: string
  days: DashboardChartDay[]
  getValue: (d: DashboardChartDay) => number
  formatValue: (n: number) => string
  barColor: string
}) {
  const slice = days.slice(-7)
  const values = slice.map(getValue)
  const peak = maxOf(values)
  return (
    <Card>
      <Text style={styles.chartTitle}>{title}</Text>
      <Text style={styles.muted}>{subtitle}</Text>
      <View style={styles.bars}>
        {slice.map((day) => {
          const v = getValue(day)
          const h = v > 0 ? Math.max(8, (v / peak) * MAX_H) : 4
          return (
            <View key={day.date} style={styles.barCol}>
              <Text style={styles.barVal} numberOfLines={1}>
                {v > 0 ? formatValue(v) : '—'}
              </Text>
              <View style={[styles.bar, { height: h, backgroundColor: barColor }]} />
              <Text style={styles.barLabel}>{day.label}</Text>
            </View>
          )
        })}
      </View>
    </Card>
  )
}

export function DashboardCharts({ days }: { days: DashboardChartDay[] }) {
  if (!days.length) return null
  return (
    <View style={styles.gap}>
      <BarChart
        title="Km (last 7 days)"
        subtitle="Trip + daily km"
        days={days}
        getValue={(d) => Number(d.km)}
        formatValue={(n) => `${fmtNum(n, 1)} km`}
        barColor={colors.accent}
      />
      <BarChart
        title="Earnings (last 7 days)"
        subtitle="Savitok + Bolt trips"
        days={days}
        getValue={(d) => Number(d.earnings)}
        formatValue={(n) => fmtKes(n)}
        barColor="#15803d"
      />
    </View>
  )
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  chartTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  muted: { fontSize: 12, color: colors.muted, marginBottom: spacing.sm },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: spacing.sm },
  barCol: { flex: 1, alignItems: 'center' },
  barVal: { fontSize: 9, color: colors.muted, marginBottom: 4 },
  bar: { width: '80%', borderRadius: 4, minHeight: 4 },
  barLabel: { fontSize: 10, color: colors.muted, marginTop: 4 },
})
