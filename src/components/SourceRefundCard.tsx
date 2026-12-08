import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, fonts, radii } from '../theme';
import { SourceRefund } from '../types';
import { formatMoney } from '../utils/money';
import { formatClock, formatFullDate } from '../utils/time';

const AMBER = '#BA7517';

function StatusIcon({ status }: { status: SourceRefund['status'] }) {
  const color = status === 'processed' ? colors.veg : status === 'failed' ? colors.nonVeg : AMBER;
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={12} r={9} />
      {status === 'processed' && <Path d="M8 12.5l2.7 2.7L16 9.8" />}
      {status === 'failed' && <Path d="M12 7.5v5.5M12 16.5v.01" />}
      {status === 'initiated' && <Path d="M12 7.5V12l3 2" />}
    </Svg>
  );
}

/** Shortens Razorpay's refund id so it fits on one line, keeping the end the bank shows. */
function shortRef(ref: string): string {
  return ref.length > 12 ? `${ref.slice(0, 5)}…${ref.slice(-4)}` : ref;
}

function RefundRow({ refund }: { refund: SourceRefund }) {
  const amount = formatMoney(refund.amount);
  const started = `${formatFullDate(refund.createdAt)}, ${formatClock(refund.createdAt) ?? ''}`.replace(/, $/, '');
  let title: string;
  let body: string;
  let note: string;
  if (refund.status === 'processed') {
    title = 'Refunded';
    body = `${amount} was sent back to the UPI / card you paid with.`;
    note = refund.processedAt ? `Completed ${formatFullDate(refund.processedAt)}.` : 'Completed.';
    if (refund.reference) note += ` Reference: ${shortRef(refund.reference)}`;
  } else if (refund.status === 'failed') {
    title = "Refund didn't go through";
    body = `${amount} is back in your Fengle credits.`;
    note = 'Contact support if you still want it refunded.';
  } else {
    title = 'Refund initiated';
    body = `${amount} is on its way to the UPI / card you paid with.`;
    note = `Usually reaches you in 5–7 business days. Started ${started}.`;
  }
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <StatusIcon status={refund.status} />
        <Text style={styles.title}>{title}</Text>
      </View>
      <Text style={styles.body}>{body}</Text>
      <Text style={styles.note}>{note}</Text>
    </View>
  );
}

/** Refunds a super admin sent back to the original payment method for this order (after a support request). */
export default function SourceRefundCard({ refunds }: { refunds: SourceRefund[] }) {
  if (!refunds.length) return null;
  return (
    <View>
      {refunds.map((r) => (
        <RefundRow key={r.id} refund={r} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.md, backgroundColor: '#FFF', borderWidth: 1, borderColor: colors.borderAlt, padding: 16, marginBottom: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: fonts.heading, fontSize: 16, color: colors.ink, letterSpacing: -0.3 },
  body: { marginTop: 8, fontSize: 13, lineHeight: 19, color: colors.ink, fontFamily: fonts.body },
  note: { marginTop: 6, fontSize: 12, lineHeight: 18, color: colors.bodyMuted, fontFamily: fonts.body },
});
