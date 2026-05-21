import { Text, StyleSheet } from 'react-native'
import { Card } from '@/components/ui'
import type { ServiceStatus } from '@/lib/types'
import { fmtNum } from '@/lib/format'
import { colors } from '@/lib/theme'

type ServiceDisplay = {
  status: ServiceStatus
  message: string | null
  kmUntil: string | null
  kmOverdue: string | null
  progressPercent: number | null
}

export function ServiceCountdown({ service }: { service: ServiceDisplay }) {
  const statusColor =
    service.status === 'past'
      ? colors.error
      : service.status === 'due' || service.status === 'near'
        ? '#b45309'
        : colors.success
  return (
    <Card>
      <Text style={styles.title}>Service</Text>
      <Text style={[styles.status, { color: statusColor }]}>
        {service.status.toUpperCase()}
      </Text>
      {service.kmUntil != null && (
        <Text style={styles.muted}>{fmtNum(service.kmUntil)} km until service</Text>
      )}
      {service.kmOverdue != null && Number(service.kmOverdue) > 0 && (
        <Text style={styles.muted}>{fmtNum(service.kmOverdue)} km overdue</Text>
      )}
      {service.message && <Text style={styles.muted}>{service.message}</Text>}
    </Card>
  )
}

const styles = StyleSheet.create({
  title: { fontWeight: '700', fontSize: 15, color: colors.text },
  status: { fontSize: 16, fontWeight: '700', marginVertical: 4 },
  muted: { fontSize: 13, color: colors.muted },
})
