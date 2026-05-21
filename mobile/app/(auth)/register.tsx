import { router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native'
import { register } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { spacing } from '@/lib/theme'
import {
  Button,
  ErrorText,
  Input,
  Label,
  Screen,
  Title,
} from '@/components/ui'

export default function RegisterScreen() {
  const { refreshUser } = useAuth()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit() {
    setError('')
    setBusy(true)
    try {
      await register(username.trim(), email.trim(), password)
      await refreshUser()
      router.replace('/(app)/(tabs)')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Registration failed')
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
          <Title>Create account</Title>
          <Label
            children="Username"
            input={
              <Input
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
              />
            }
          />
          <Label
            children="Email"
            input={
              <Input
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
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
            title={busy ? 'Creating…' : 'Register'}
            onPress={onSubmit}
            disabled={busy}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: spacing.lg },
})
