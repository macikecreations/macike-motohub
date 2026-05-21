import { Picker } from '@react-native-picker/picker'
import { StyleSheet, View, Text } from 'react-native'
import { useBikes } from '@/lib/bikes'
import { colors, spacing } from '@/lib/theme'

export function BikePicker() {
  const { bikes, selectedBikeId, setSelectedBikeId } = useBikes()
  if (bikes.length === 0) return null
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Bike</Text>
      <View style={styles.pickerBox}>
        <Picker
          selectedValue={selectedBikeId ?? bikes[0].id}
          onValueChange={(v) => setSelectedBikeId(Number(v))}
        >
          {bikes.map((b) => (
            <Picker.Item key={b.id} label={b.name} value={b.id} />
          ))}
        </Picker>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 4 },
  pickerBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
})
