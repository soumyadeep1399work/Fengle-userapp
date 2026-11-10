import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts, radii, spacing } from '../theme';
import { SupportCategory, SupportTicket } from '../types';
import { createTicket } from '../api/support';
import { useOrders } from '../context/OrdersContext';
import { SUPPORT_CATEGORIES, orderRef } from '../utils/support';
import { BackChevronIcon } from '../components/Icons';
import PrimaryButton from '../components/PrimaryButton';

type Props = NativeStackScreenProps<RootStackParamList, 'SupportNew'>;

const MIN_LEN = 10;
const MAX_LEN = 1000;
const RECENT_ORDERS = 5;

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong. Please try again.';
}

export default function SupportNewScreen({ navigation, route }: Props) {
  const { orders } = useOrders();
  const [category, setCategory] = useState<SupportCategory | null>(route.params?.category ?? null);
  const [orderId, setOrderId] = useState<string | null>(route.params?.orderId ?? null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<SupportTicket | null>(null);

  const recent = orders.slice(0, RECENT_ORDERS);
  // The order the customer arrived with may be older than the recent few; keep it selectable.
  const pinned = orderId && !recent.some((o) => o.id === orderId) ? orders.find((o) => o.id === orderId) : undefined;
  const choices = pinned ? [pinned, ...recent] : recent;

  const valid = !!category && message.trim().length >= MIN_LEN;

  async function handleSubmit() {
    if (!category || !valid) return;
    setSending(true);
    setError('');
    try {
      setDone(await createTicket({ category, orderId, message }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.doneWrap}>
          <View style={styles.tick}><Text style={styles.tickMark}>✓</Text></View>
          <Text style={styles.doneTitle}>We’ve got your complaint</Text>
          <Text style={styles.doneLabel}>Your complaint number</Text>
          <Text style={styles.doneRef}>{done.reference}</Text>
          <Text style={styles.doneBody}>
            Our team will look into it and reply here. Keep this number handy if you contact us about it.
          </Text>
          <PrimaryButton
            label="View my complaints"
            onPress={() => {
              const hasList = navigation.getState().routes.some((r) => r.name === 'Support');
              if (hasList) navigation.popTo('Support');
              else navigation.replace('Support');
            }}
            style={{ marginTop: 22, alignSelf: 'stretch' }}
          />
          <PrimaryButton label="Done" variant="ghost" onPress={() => navigation.goBack()} style={{ marginTop: 6, alignSelf: 'stretch' }} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8}><BackChevronIcon size={19} /></Pressable>
        <Text style={styles.headerTitle}>Raise a complaint</Text>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : -24}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.fieldLabel}>What’s it about?</Text>
          {SUPPORT_CATEGORIES.map((c) => {
            const selected = c.id === category;
            return (
              <Pressable key={c.id} onPress={() => setCategory(c.id)} style={[styles.option, selected && styles.optionSelected]}>
                <View style={styles.radio}>{selected && <View style={styles.radioDot} />}</View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionLabel}>{c.label}</Text>
                  <Text style={styles.optionSub}>{c.sub}</Text>
                </View>
              </Pressable>
            );
          })}

          {choices.length > 0 && category !== 'general' && (
            <>
              <Text style={styles.fieldLabel}>Which order? (optional)</Text>
              {choices.map((o) => {
                const selected = o.id === orderId;
                return (
                  <Pressable key={o.id} onPress={() => setOrderId(selected ? null : o.id)} style={[styles.option, selected && styles.optionSelected]}>
                    <View style={styles.radio}>{selected && <View style={styles.radioDot} />}</View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.optionLabel}>{orderRef(o.id)} · {o.catName}</Text>
                      <Text style={styles.optionSub}>{o.placedDate} · {o.placedTime} · ₹{o.total}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </>
          )}

          <Text style={styles.fieldLabel}>Tell us what happened</Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Describe the problem so we can fix it quickly"
            placeholderTextColor={colors.faint}
            maxLength={MAX_LEN}
            multiline
            style={styles.input}
          />
          <Text style={styles.counter}>
            {message.trim().length < MIN_LEN ? `At least ${MIN_LEN} characters` : `${message.length}/${MAX_LEN}`}
          </Text>

          {!!error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>

        <View style={styles.footer}>
          <PrimaryButton label={sending ? 'Sending…' : 'Submit complaint'} disabled={!valid || sending} onPress={handleSubmit} />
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
  scroll: { padding: 18, paddingBottom: 24 },
  fieldLabel: { fontSize: 11, fontFamily: fonts.bodyBold, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight, marginTop: spacing.lg, marginBottom: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderRadius: radii.md, borderWidth: 1.5, borderColor: colors.borderAlt, backgroundColor: colors.white, marginBottom: 8 },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  radio: { width: 17, height: 17, borderRadius: 9, borderWidth: 1.5, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  optionLabel: { fontSize: 13.5, fontFamily: fonts.bodyExtraBold, color: colors.ink },
  optionSub: { marginTop: 2, fontSize: 11.5, color: colors.bodyMuted },
  input: {
    minHeight: 120, borderRadius: radii.md, borderWidth: 1.5, borderColor: colors.border, padding: spacing.lg, paddingTop: 14,
    fontSize: 14, lineHeight: 20, fontFamily: fonts.bodyMedium, color: colors.ink, textAlignVertical: 'top',
  },
  counter: { marginTop: 6, fontSize: 11, color: colors.mutedLight, textAlign: 'right' },
  error: { marginTop: spacing.lg, fontSize: 12.5, lineHeight: 18, fontFamily: fonts.bodyBold, color: colors.conflictRed },
  footer: { padding: 14, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: colors.borderAlt },
  doneWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  tick: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.vegTintBg, alignItems: 'center', justifyContent: 'center' },
  tickMark: { fontSize: 30, color: colors.veg },
  doneTitle: { marginTop: 18, fontFamily: fonts.heading, fontSize: 21, color: colors.ink, textAlign: 'center' },
  doneLabel: { marginTop: 16, fontSize: 11, fontFamily: fonts.bodyBold, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  doneRef: { marginTop: 4, fontFamily: fonts.heading, fontSize: 26, color: colors.primaryMid, letterSpacing: 0.5 },
  doneBody: { marginTop: 14, fontSize: 13, lineHeight: 20, color: colors.bodyMuted, textAlign: 'center' },
});
