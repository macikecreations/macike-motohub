import { Link, router } from 'expo-router'
import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native'
import { login } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { colors, spacing } from '@/lib/theme'
import { getApiBaseUrl } from '@/lib/config'
import {
  Button,
  ErrorText,
  Input,
  Label,
  Screen,
  Title,
} from '@/components/ui'

export default function LoginScreen() {
  const { refreshUser } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit() {
    setError('')
    setBusy(true)
    try {
      await login(username.trim(), password)
      await refreshUser()
      router.replace('/(app)/(tabs)')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.pad}>
          <Title>Macike Motohub</Title>
          <Text style={styles.muted}>
            Same account as the website. API: {getApiBaseUrl()}
          </Text>
          <Label
            children="Username"
            input={
              <Input
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
              />
            }
          />
          <Label
            children="Password"
            input={
              <Input
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            }
          />
          <ErrorText message={error} />
          <Button
            title={busy ? 'Signing in…' : 'Sign in'}
            onPress={onSubmit}
            disabled={busy}
          />
          <Link href="/(auth)/register" style={styles.link}>
            Create an account
          </Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: spacing.lg, paddingTop: spacing.xl },
  muted: { color: colors.muted, marginBottom: spacing.lg, fontSize: 13 },
  link: {
    color: colors.accent,
    textAlign: 'center',
    marginTop: spacing.lg,
    fontWeight: '600',
  },
})
