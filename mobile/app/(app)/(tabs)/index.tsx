import { useEffect, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { api } from '@/lib/api'
import { useBikes } from '@/lib/bikes'
import type { ActivityItem, Dashboard } from '@/lib/types'
import { fmtKes, fmtNum } from '@/lib/format'
import { colors, spacing } from '@/lib/theme'
import { Card, ErrorText, Loader, Muted, Title } from '@/components/ui'

export default function DashboardScreen() {
  const { selectedBike, bikes, loading: bikesLoading, reloadBikes } = useBikes()
  const now = new Date()
  const [dash, setDash] = useState<Dashboard | null>(null)
  const [activity, setActivity] = useState<ActivityItem[]>([])
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  async function load() {
    if (!selectedBike) return
    setError('')
    const [d, a] = await Promise.all([
      api.dashboard(selectedBike.id, now.getFullYear(), now.getMonth() + 1),
      api.activity(selectedBike.id),
    ])
    setDash(d)
    setActivity(a.results)
  }

  useEffect(() => {
    if (!selectedBike) return
    load().catch((e) =>
      setError(e instanceof Error ? e.message : 'Failed to load'),
    )
  }, [selectedBike?.id])

  async function onRefresh() {
    setRefreshing(true)
    try {
      await reloadBikes()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setRefreshing(false)
    }
  }

  if (bikesLoading) return <Loader />

  if (!selectedBike) {
    return (
      <ScrollView contentContainerStyle={styles.pad}>
        <Title>Add a bike</Title>
        <Muted>Open the Bikes tab to add your motorcycle first.</Muted>
      </ScrollView>
    )
  }

  return (
    <ScrollView
      contentContainerStyle={styles.pad}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <Title>{selectedBike.name}</Title>
      <Muted>
        {`Odo ${fmtNum(selectedBike.odometer_current)} km${
          selectedBike.fuel_level_liters != null &&
          selectedBike.fuel_tank_total_liters != null
            ? ` · Fuel ${fmtNum(selectedBike.fuel_level_liters)} / ${fmtNum(selectedBike.fuel_tank_total_liters)} L`
            : ''
        }`}
      </Muted>
      <ErrorText message={error} />
      {dash && (
        <>
          <Card>
            <Text style={styles.statLabel}>Today</Text>
            <Text style={styles.statValue}>
              {dash.trips_today_count} trips · {fmtNum(dash.km_today)} km
            </Text>
            <Text style={styles.statSub}>
              Gig pay {fmtKes(dash.delivery_earnings_today)}
            </Text>
          </Card>
          <Card>
            <Text style={styles.statLabel}>This month</Text>
            <View style={styles.row}>
              <View style={styles.col}>
                <Text style={styles.mini}>Km</Text>
                <Text style={styles.statValue}>{fmtNum(dash.distance_km_total)}</Text>
              </View>
              <View style={styles.col}>
                <Text style={styles.mini}>Gig pay</Text>
                <Text style={styles.statValue}>
                  {fmtKes(dash.delivery_trip_earnings)}
                </Text>
              </View>
              <View style={styles.col}>
                <Text style={styles.mini}>Costs</Text>
                <Text style={styles.statValue}>{fmtKes(dash.expense_total)}</Text>
              </View>
            </View>
            <Text style={styles.statSub}>
              Savitok {fmtKes(dash.delivery_savitok_earnings)} · Bolt{' '}
              {fmtKes(dash.delivery_bolt_earnings)}
            </Text>
          </Card>
        </>
      )}
      <Text style={styles.section}>Recent activity</Text>
      {activity.length === 0 ? (
        <Muted>No activity yet — log a delivery or fuel top-up.</Muted>
      ) : (
        activity.map((item) => (
          <View key={`${item.type}-${item.at}`} style={styles.activity}>
            <Text style={styles.activityTitle}>{item.summary}</Text>
            <Text style={styles.activityDetail}>{item.detail}</Text>
            {item.amount != null && (
              <Text style={styles.activityAmount}>{fmtKes(item.amount)}</Text>
            )}
          </View>
        ))
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md, paddingBottom: spacing.xl },
  statLabel: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  statValue: { fontSize: 18, fontWeight: '700', color: colors.text },
  statSub: { fontSize: 13, color: colors.muted, marginTop: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  col: { flex: 1 },
  mini: { fontSize: 12, color: colors.muted },
  section: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  activity: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: 8,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  activityTitle: { fontWeight: '600', color: colors.text },
  activityDetail: { color: colors.muted, fontSize: 13, marginTop: 2 },
  activityAmount: { color: colors.accent, fontWeight: '600', marginTop: 4 },
})
