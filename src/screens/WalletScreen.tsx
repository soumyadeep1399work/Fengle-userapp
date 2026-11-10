import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts, radii } from '../theme';
import { WalletSummary, fetchWalletSummary } from '../api/wallet';
import { useProfile } from '../context/ProfileContext';
import { BackChevronIcon } from '../components/Icons';
import PrimaryButton from '../components/PrimaryButton';

type Props = NativeStackScreenProps<RootStackParamList, 'Wallet'>;

export default function WalletScreen({ navigation }: Props) {
  const { refreshProfile } = useProfile();
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setSummary(await fetchWalletSummary());
      setStatus('ready');
      refreshProfile(); // keeps the balance shown on the Account screen in step
    } catch {
      setStatus((s) => (s === 'ready' ? s : 'error'));
    }
  }, [refreshProfile]);

  // Credits change when orders are paid or refunded, so reload whenever this screen opens.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8}><BackChevronIcon size={19} /></Pressable>
        <Text style={styles.title}>Fengle credits</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.scroll}
        style={{ flex: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      >
        <View style={styles.balanceCard}>
          <Text style={styles.balanceEyebrow}>Available credits</Text>
          <Text style={styles.balanceValue}>{summary ? `₹${summary.balance.toFixed(2)}` : '—'}</Text>
          <Text style={styles.balanceNote}>Use them as a payment option at checkout. Credits come from refunds and goodwill — there&apos;s nothing to top up.</Text>
        </View>

        <View style={styles.totalsRow}>
          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>Credits received</Text>
            <Text style={[styles.totalValue, { color: colors.veg }]}>{summary ? `₹${summary.received.toFixed(2)}` : '—'}</Text>
          </View>
          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>Credits used</Text>
            <Text style={styles.totalValue}>{summary ? `₹${summary.used.toFixed(2)}` : '—'}</Text>
          </View>
        </View>

        <Text style={styles.sectionHead}>Transaction history</Text>

        {status === 'loading' && <ActivityIndicator style={styles.state} color={colors.primary} />}

        {status === 'error' && (
          <View style={styles.state}>
            <Text style={styles.stateText}>Couldn’t load your credits.</Text>
            <PrimaryButton label="Try again" onPress={load} height={42} style={{ marginTop: 10 }} />
          </View>
        )}

        {status === 'ready' && summary && summary.entries.length === 0 && (
          <Text style={[styles.stateText, styles.state]}>No credit activity yet.</Text>
        )}

        {(summary?.entries ?? []).map((w) => {
          const positive = w.sign === '+';
          return (
            <View key={w.id} style={styles.row}>
              <View style={[styles.iconCircle, { backgroundColor: positive ? colors.vegTintBg : colors.greyChipBg }]}>
                <Text style={[styles.iconSign, { color: positive ? colors.veg : colors.bodyMuted }]}>{w.sign}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{w.label}</Text>
                <Text style={styles.rowSub}>{w.sub}</Text>
              </View>
              <Text style={[styles.rowAmount, { color: positive ? colors.veg : colors.ink }]}>{w.sign}₹{w.amount}</Text>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.borderAlt },
  title: { fontFamily: fonts.heading, fontSize: 19, color: colors.ink },
  scroll: { padding: 18, paddingBottom: 24 },
  totalsRow: { marginTop: 12, flexDirection: 'row', gap: 12 },
  totalCard: { flex: 1, padding: 14, borderRadius: radii.md, borderWidth: 1, borderColor: colors.borderAlt },
  totalLabel: { fontSize: 11.5, fontFamily: fonts.bodyBold, color: colors.mutedLight },
  totalValue: { marginTop: 4, fontFamily: fonts.heading, fontSize: 18, color: colors.ink },
  balanceCard: { borderRadius: radii.lg, backgroundColor: colors.ink, padding: 20 },
  balanceEyebrow: { fontSize: 11, fontFamily: fonts.bodyBold, letterSpacing: 1.2, textTransform: 'uppercase', color: 'rgba(255,248,244,0.65)' },
  balanceValue: { marginTop: 6, fontFamily: fonts.heading, fontSize: 28, color: colors.surfaceCream, letterSpacing: -0.7 },
  balanceNote: { marginTop: 8, fontSize: 11.5, lineHeight: 17, color: 'rgba(255,248,244,0.65)' },
  sectionHead: { marginTop: 18, fontSize: 11, fontFamily: fonts.bodyBold, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  state: { marginTop: 24 },
  stateText: { fontSize: 13, color: colors.bodyMuted, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  iconCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  iconSign: { fontSize: 15, fontFamily: fonts.bodyBold },
  rowLabel: { fontSize: 13.5, fontFamily: fonts.bodyBold, color: colors.ink },
  rowSub: { marginTop: 2, fontSize: 11, color: colors.mutedLight },
  rowAmount: { fontSize: 13.5, fontFamily: fonts.bodyExtraBold },
});
