import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts, radii, spacing } from '../theme';
import { useProfile } from '../context/ProfileContext';
import { requestPhoneChange, verifyPhoneChange } from '../api/profile';
import { BackChevronIcon } from '../components/Icons';
import PrimaryButton from '../components/PrimaryButton';

type Props = NativeStackScreenProps<RootStackParamList, 'ChangePhone'>;

const RESEND_SECONDS = 30;

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong. Please try again.';
}

export default function ChangePhoneScreen({ navigation }: Props) {
  const { profile, refreshProfile } = useProfile();
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const phoneOk = /^[6-9]\d{9}$/.test(phone);
  const sameAsCurrent = phone === profile?.phone;

  async function sendCode() {
    if (!phoneOk || sameAsCurrent || busy) return;
    setBusy(true);
    setError('');
    try {
      await requestPhoneChange(phone);
      setStep('otp');
      setOtp('');
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (otp.length !== 6 || busy) return;
    setBusy(true);
    setError('');
    try {
      await verifyPhoneChange(phone, otp);
      await refreshProfile();
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.doneWrap}>
          <View style={styles.tick}><Text style={styles.tickMark}>✓</Text></View>
          <Text style={styles.doneTitle}>Number updated</Text>
          <Text style={styles.doneBody}>From now on, log in to Fengle with +91 {phone}.</Text>
          <PrimaryButton label="Done" onPress={() => navigation.goBack()} style={{ marginTop: 22, alignSelf: 'stretch' }} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => (step === 'otp' ? (setStep('phone'), setError('')) : navigation.goBack())} hitSlop={8}>
          <BackChevronIcon size={19} />
        </Pressable>
        <Text style={styles.headerTitle}>Change mobile number</Text>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : -24}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {step === 'phone' ? (
            <>
              <Text style={styles.intro}>
                Your number is how you log in. We’ll send a code to the new number to make sure it’s yours.
              </Text>
              <Text style={styles.fieldLabel}>Current number</Text>
              <View style={[styles.input, styles.readOnly]}>
                <Text style={styles.readOnlyText}>+91 {profile?.phone}</Text>
              </View>
              <Text style={styles.fieldLabel}>New mobile number</Text>
              <View style={styles.phoneRow}>
                <View style={styles.prefix}><Text style={styles.prefixText}>+91</Text></View>
                <TextInput
                  value={phone}
                  onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, '').slice(0, 10))}
                  keyboardType="number-pad"
                  placeholder="10-digit number"
                  placeholderTextColor={colors.faint}
                  maxLength={10}
                  autoFocus
                  style={[styles.input, styles.phoneInput]}
                />
              </View>
              {sameAsCurrent && phone.length === 10 && <Text style={styles.error}>That’s already your number.</Text>}
              {!!error && <Text style={styles.error}>{error}</Text>}
            </>
          ) : (
            <>
              <Text style={styles.intro}>Enter the 6-digit code we sent to +91 {phone}.</Text>
              <Text style={styles.fieldLabel}>Code</Text>
              <TextInput
                value={otp}
                onChangeText={(t) => setOtp(t.replace(/[^0-9]/g, '').slice(0, 6))}
                keyboardType="number-pad"
                autoComplete="sms-otp"
                textContentType="oneTimeCode"
                placeholder="• • • • • •"
                placeholderTextColor={colors.faint}
                maxLength={6}
                autoFocus
                style={[styles.input, styles.otpInput]}
              />
              {!!error && <Text style={styles.error}>{error}</Text>}
              <View style={styles.resendRow}>
                {cooldown > 0 ? (
                  <Text style={styles.resend}>Resend in 0:{String(cooldown).padStart(2, '0')}</Text>
                ) : (
                  <Pressable onPress={sendCode} hitSlop={8}>
                    <Text style={styles.resendActive}>Resend code</Text>
                  </Pressable>
                )}
              </View>
            </>
          )}
        </ScrollView>

        <View style={styles.footer}>
          {step === 'phone' ? (
            <PrimaryButton label={busy ? 'Sending…' : 'Send code'} disabled={!phoneOk || sameAsCurrent || busy} onPress={sendCode} />
          ) : (
            <PrimaryButton label={busy ? 'Verifying…' : 'Verify and change'} disabled={otp.length !== 6 || busy} onPress={verify} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.borderAlt },
  headerTitle: { fontFamily: fonts.heading, fontSize: 19, color: colors.ink },
  scroll: { padding: 18 },
  intro: { fontSize: 13, lineHeight: 19, color: colors.bodyMuted },
  fieldLabel: { fontSize: 11, fontFamily: fonts.bodyBold, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight, marginTop: spacing.lg, marginBottom: 8 },
  input: {
    height: 50, borderRadius: radii.md, borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: spacing.lg, fontSize: 14.5, fontFamily: fonts.bodyMedium, color: colors.ink, justifyContent: 'center',
  },
  readOnly: { backgroundColor: colors.surfaceAlt, borderColor: colors.borderAlt },
  readOnlyText: { fontSize: 14.5, fontFamily: fonts.bodyMedium, color: colors.mutedLight },
  phoneRow: { flexDirection: 'row', gap: 8 },
  prefix: { height: 50, paddingHorizontal: 14, borderRadius: radii.md, borderWidth: 1.5, borderColor: colors.borderAlt, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  prefixText: { fontSize: 14.5, fontFamily: fonts.bodyBold, color: colors.ink },
  phoneInput: { flex: 1 },
  otpInput: { textAlign: 'center', fontSize: 22, letterSpacing: 8, fontFamily: fonts.bodyExtraBold },
  error: { marginTop: 10, fontSize: 12.5, lineHeight: 18, fontFamily: fonts.bodyBold, color: colors.conflictRed },
  resendRow: { marginTop: 14, flexDirection: 'row' },
  resend: { fontSize: 12.5, color: colors.mutedLight },
  resendActive: { fontSize: 12.5, fontFamily: fonts.bodyExtraBold, color: colors.primaryMid },
  footer: { padding: 14, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: colors.borderAlt },
  doneWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  tick: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.vegTintBg, alignItems: 'center', justifyContent: 'center' },
  tickMark: { fontSize: 30, color: colors.veg },
  doneTitle: { marginTop: 18, fontFamily: fonts.heading, fontSize: 21, color: colors.ink, textAlign: 'center' },
  doneBody: { marginTop: 10, fontSize: 13, lineHeight: 20, color: colors.bodyMuted, textAlign: 'center' },
});
