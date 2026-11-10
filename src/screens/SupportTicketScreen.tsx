import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts, radii } from '../theme';
import { SupportTicket } from '../types';
import { fetchTicket } from '../api/support';
import { categoryLabel, orderRef, statusColors, statusLabel } from '../utils/support';
import { formatClock, formatFullDate } from '../utils/time';
import { usePullRefresh } from '../utils/usePullRefresh';
import { BackChevronIcon } from '../components/Icons';
import PrimaryButton from '../components/PrimaryButton';

type Props = NativeStackScreenProps<RootStackParamList, 'SupportTicket'>;

export default function SupportTicketScreen({ navigation, route }: Props) {
  const { ticketId } = route.params;
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(async () => {
    try {
      setTicket(await fetchTicket(ticketId));
      setStatus('ready');
    } catch {
      setStatus((s) => (s === 'ready' ? s : 'error'));
    }
  }, [ticketId]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = usePullRefresh(load);
  const c = ticket ? statusColors(ticket.status) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8}><BackChevronIcon size={19} /></Pressable>
        <Text style={styles.headerTitle}>Complaint</Text>
      </View>

      {status === 'loading' && <ActivityIndicator style={styles.state} color={colors.primary} />}

      {status === 'error' && (
        <View style={styles.state}>
          <Text style={styles.stateText}>Couldn’t load this complaint.</Text>
          <PrimaryButton label="Try again" onPress={load} height={42} style={{ marginTop: 10 }} />
        </View>
      )}

      {ticket && c && (
        <ScrollView contentContainerStyle={styles.scroll} refreshControl={refresh}>
          <View style={styles.topRow}>
            <Text style={styles.ref}>{ticket.reference}</Text>
            <View style={[styles.chip, { backgroundColor: c.bg }]}>
              <Text style={[styles.chipLabel, { color: c.fg }]}>{statusLabel(ticket.status)}</Text>
            </View>
          </View>
          <Text style={styles.meta}>
            {categoryLabel(ticket.category)}
            {ticket.orderId ? ` · Order ${orderRef(ticket.orderId)}` : ''}
          </Text>
          <Text style={styles.meta}>
            Raised {formatFullDate(ticket.createdAt)}{formatClock(ticket.createdAt) ? `, ${formatClock(ticket.createdAt)}` : ''}
          </Text>

          <Text style={styles.sectionHead}>Your message</Text>
          <View style={styles.box}>
            <Text style={styles.body}>{ticket.message}</Text>
          </View>

          <Text style={styles.sectionHead}>Reply from Fengle</Text>
          {ticket.resolutionNote ? (
            <View style={[styles.box, styles.replyBox]}>
              <Text style={styles.body}>{ticket.resolutionNote}</Text>
              {!!ticket.resolvedAt && <Text style={styles.replyDate}>Resolved on {formatFullDate(ticket.resolvedAt)}</Text>}
            </View>
          ) : (
            <Text style={styles.waiting}>
              {ticket.status === 'in_progress'
                ? 'Our team is working on this. We’ll reply here as soon as it’s sorted.'
                : 'We’ve received this and will reply here soon.'}
            </Text>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.borderAlt },
  headerTitle: { fontFamily: fonts.heading, fontSize: 19, color: colors.ink },
  state: { marginTop: 60, paddingHorizontal: 24, alignItems: 'center' },
  stateText: { fontSize: 13.5, lineHeight: 20, color: colors.bodyMuted, textAlign: 'center' },
  scroll: { padding: 18, paddingBottom: 28 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ref: { fontFamily: fonts.heading, fontSize: 22, color: colors.ink, letterSpacing: 0.3 },
  chip: { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  chipLabel: { fontSize: 11, fontFamily: fonts.bodyExtraBold },
  meta: { marginTop: 4, fontSize: 12, color: colors.mutedLight },
  sectionHead: { marginTop: 22, marginBottom: 8, fontSize: 11, fontFamily: fonts.bodyBold, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  box: { padding: 14, borderRadius: radii.md, borderWidth: 1, borderColor: colors.borderAlt },
  replyBox: { borderColor: colors.veg, backgroundColor: colors.vegTintBg },
  body: { fontSize: 13.5, lineHeight: 20, color: colors.ink },
  replyDate: { marginTop: 10, fontSize: 11, color: colors.bodyMuted },
  waiting: { fontSize: 13, lineHeight: 19, color: colors.bodyMuted },
});
