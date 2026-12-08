import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radii, spacing } from '../theme';
import { useProfile } from '../context/ProfileContext';
import { useAuth } from '../context/AuthContext';
import PrimaryButton from '../components/PrimaryButton';

// Same rule as the server: 2–60 characters of letters, spaces and . ' - (any script, so no \p{L}, which older Hermes lacks).
const NOT_A_NAME = /[0-9_!@#$%^&*()+=[\]{};:"\|,<>/?~`₹€£]/;

export function nameProblem(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 2) return 'Enter at least 2 letters.';
  if (name.length > 60) return 'Keep it under 60 characters.';
  if (NOT_A_NAME.test(name) || !/^[^ .'’-]/.test(name)) return 'Use letters only (spaces, dots, apostrophes and hyphens are fine).';
  return null;
}

/** Shown right after login (and on app start) until the customer has a name. There is no skip. */
export default function NameRequiredScreen() {
  const { updateProfile } = useProfile();
  const { logout } = useAuth();
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const problem = nameProblem(name);

  async function handleSave() {
    setTouched(true);
    if (problem) return;
    setSaving(true);
    setError('');
    try {
      await updateProfile({ name: name.trim().replace(/\s+/g, ' ') });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>What should we call you?</Text>
          <Text style={styles.sub}>Your name is needed to place orders. Your rider and our support team use it for your deliveries.</Text>

          <TextInput
            value={name}
            onChangeText={(t) => {
              setName(t);
              setError('');
            }}
            onBlur={() => setTouched(true)}
            placeholder="Your full name"
            placeholderTextColor={colors.faint}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            autoFocus
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={handleSave}
            style={styles.input}
          />
          {touched && !!problem && <Text style={styles.error}>{problem}</Text>}
          {!!error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>

        <View style={styles.footer}>
          <PrimaryButton label={saving ? 'Saving…' : 'Continue'} disabled={saving || (touched && !!problem)} onPress={handleSave} />
          <Text style={styles.switch} onPress={logout}>Use a different number</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  scroll: { padding: 22, paddingTop: 48 },
  title: { fontFamily: fonts.heading, fontSize: 24, color: colors.ink, letterSpacing: -0.5 },
  sub: { marginTop: 8, fontSize: 13.5, lineHeight: 20, color: colors.bodyMuted, fontFamily: fonts.body },
  input: {
    marginTop: 28, height: 52, borderRadius: radii.md, borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: spacing.lg, fontSize: 15, fontFamily: fonts.bodyMedium, color: colors.ink,
  },
  error: { marginTop: 8, fontSize: 12.5, lineHeight: 18, fontFamily: fonts.bodyBold, color: colors.conflictRed },
  footer: { padding: 14, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: colors.borderAlt },
  switch: { marginTop: 12, textAlign: 'center', fontSize: 13, fontFamily: fonts.bodyBold, color: colors.primaryMid },
});
