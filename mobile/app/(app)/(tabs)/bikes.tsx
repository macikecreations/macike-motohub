import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { api } from '@/lib/api'
import { useBikes } from '@/lib/bikes'
import { colors, spacing } from '@/lib/theme'
import {
  Button,
  Card,
  ErrorText,
  Input,
  Label,
  Muted,
  SuccessText,
  Title,
} from '@/components/ui'

export default function BikesScreen() {
  const { bikes, selectedBike, setSelectedBikeId, reloadBikes } = useBikes()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  async function addBike() {
    if (!name.trim()) {
      setError('Enter a bike name.')
      return
    }
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await api.createBike({
        name: name.trim(),
        odometer_current: '0',
        delivery_vehicle_type: 'MOTORBIKE',
      })
      setName('')
      await reloadBikes()
      setSuccess('Bike added.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Title>Your bikes</Title>
      <Muted>Same bikes as on the website — one account, one backend.</Muted>
      <ErrorText message={error} />
      <SuccessText message={success} />
      {bikes.map((b) => (
        <Card key={b.id}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.bikeName}>{b.name}</Text>
              <Text style={styles.odo}>Odo {b.odometer_current} km</Text>
            </View>
            {selectedBike?.id === b.id ? (
              <Text style={styles.active}>Active</Text>
            ) : (
              <Button
                title="Use"
                variant="ghost"
                onPress={() => setSelectedBikeId(b.id)}
              />
            )}
          </View>
        </Card>
      ))}
      <Text style={styles.section}>Add bike</Text>
      <Label
        children="Name"
        input={<Input value={name} onChangeText={setName} placeholder="e.g. CB150" />}
      />
      <Button title={busy ? 'Adding…' : 'Add bike'} onPress={addBike} disabled={busy} />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  pad: { padding: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  bikeName: { fontSize: 17, fontWeight: '700', color: colors.text },
  odo: { color: colors.muted, fontSize: 13 },
  active: { color: colors.accent, fontWeight: '700' },
  section: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    color: colors.text,
  },
})
