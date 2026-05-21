import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native'
import { colors, spacing } from '@/lib/theme'

export function Screen({ children }: { children: React.ReactNode }) {
  return <View style={styles.screen}>{children}</View>
}

export function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>
}

export function Title({ children }: { children: string }) {
  return <Text style={styles.title}>{children}</Text>
}

export function Muted({ children }: { children: string }) {
  return <Text style={styles.muted}>{children}</Text>
}

export function Label({
  children,
  input,
}: {
  children: string
  input: React.ReactNode
}) {
  return (
    <View style={styles.label}>
      <Text style={styles.labelText}>{children}</Text>
      {input}
    </View>
  )
}

export function Input(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      style={styles.input}
      {...props}
    />
  )
}

export function Button({
  title,
  onPress,
  disabled,
  variant = 'primary',
}: {
  title: string
  onPress: () => void
  disabled?: boolean
  variant?: 'primary' | 'ghost'
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        variant === 'primary' ? styles.btnPrimary : styles.btnGhost,
        (disabled || pressed) && styles.btnDisabled,
      ]}
    >
      <Text
        style={
          variant === 'primary' ? styles.btnPrimaryText : styles.btnGhostText
        }
      >
        {title}
      </Text>
    </Pressable>
  )
}

export function ErrorText({ message }: { message: string }) {
  if (!message) return null
  return <Text style={styles.error}>{message}</Text>
}

export function SuccessText({ message }: { message: string }) {
  if (!message) return null
  return <Text style={styles.success}>{message}</Text>
}

export function Loader() {
  return (
    <View style={styles.loader}>
      <ActivityIndicator color={colors.accent} />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  muted: { fontSize: 14, color: colors.muted, marginBottom: spacing.sm },
  label: { marginBottom: spacing.md },
  labelText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  btnPrimary: {
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  btnPrimaryText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  btnGhost: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnGhostText: { color: colors.accent, fontWeight: '600' },
  btnDisabled: { opacity: 0.5 },
  error: { color: colors.error, marginBottom: spacing.sm },
  success: { color: colors.success, marginBottom: spacing.sm },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
})
