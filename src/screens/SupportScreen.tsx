import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts, radii } from '../theme';
import { SupportTicket } from '../types';
import { fetchMyTickets } from '../api/support';
import { categoryLabel, statusColors, statusLabel } from '../utils/support';
import { formatFullDate } from '../utils/time';
import { usePullRefresh } from '../utils/usePullRefresh';
import { BackChevronIcon } from '../components/Icons';
import PrimaryButton from '../components/PrimaryButton';

type Props = NativeStackScreenProps<RootStackParamList, 'Support'>;

export default function SupportScreen({ navigation }: Props) {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(async () => {
    try {
      setTickets(await fetchMyTickets());
      setStatus('ready');
    } catch {
      setStatus((s) => (s === 'ready' ? s : 'error'));
    }
  }, []);

  // A resolved complaint or a just-submitted one should show without pulling to refresh.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const refresh = usePullRefresh(load);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8}><BackChevronIcon size={19} /></Pressable>
        <Text style={styles.headerTitle}>Help & support</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} refreshControl={refresh}>
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>Something not right?</Text>
          <Text style={styles.heroBody}>
            Tell us what happened and we’ll look into it. You’ll get a complaint number to track it here.
          </Text>
          <PrimaryButton label="Raise a complaint" onPress={() => navigation.navigate('SupportNew')} style={{ marginTop: 14 }} />
        </View>

        <Text style={styles.sectionHead}>Your complaints</Text>

        {status === 'loading' && <ActivityIndicator style={styles.state} color={colors.primary} />}

        {status === 'error' && (
          <View style={styles.state}>
            <Text style={styles.stateText}>Couldn’t load your complaints. Check your connection and try again.</Text>
            <PrimaryButton label="Try again" onPress={load} height={42} style={{ marginTop: 10 }} />
          </View>
        )}

        {status === 'ready' && tickets.length === 0 && (
          <Text style={[styles.stateText, styles.state]}>No complaints yet.</Text>
        )}

        {tickets.map((t) => {
          const c = statusColors(t.status);
          return (
            <Pressable key={t.id} onPress={() => navigation.navigate('SupportTicket', { ticketId: t.id })} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.ref}>{t.reference}</Text>
                <View style={[styles.chip, { backgroundColor: c.bg }]}>
                  <Text style={[styles.chipLabel, { color: c.fg }]}>{statusLabel(t.status)}</Text>
                </View>
              </View>
              <Text style={styles.cat}>{categoryLabel(t.category)} · {formatFullDate(t.createdAt)}</Text>
              <Text style={styles.snippet} numberOfLines={2}>{t.message}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.borderAlt },
  headerTitle: { fontFamily: fonts.heading, fontSize: 19, color: colors.ink },
  scroll: { padding: 18, paddingBottom: 28 },
  heroCard: { padding: 18, borderRadius: radii.lg, backgroundColor: colors.primaryTint },
  heroTitle: { fontFamily: fonts.heading, fontSize: 18, color: colors.ink },
  heroBody: { marginTop: 6, fontSize: 12.5, lineHeight: 19, color: colors.bodyMuted },
  sectionHead: { marginTop: 22, marginBottom: 8, fontSize: 11, fontFamily: fonts.bodyBold, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  state: { marginTop: 18 },
  stateText: { fontSize: 13, lineHeight: 19, color: colors.bodyMuted, textAlign: 'center' },
  card: { padding: 14, borderRadius: radii.md, borderWidth: 1, borderColor: colors.borderAlt, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ref: { fontSize: 14, fontFamily: fonts.bodyExtraBold, color: colors.ink, letterSpacing: 0.3 },
  chip: { borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3 },
  chipLabel: { fontSize: 10.5, fontFamily: fonts.bodyExtraBold },
  cat: { marginTop: 4, fontSize: 11.5, color: colors.mutedLight },
  snippet: { marginTop: 8, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
});
