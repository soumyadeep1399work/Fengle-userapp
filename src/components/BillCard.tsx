import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, fonts } from '../theme';
import { formatMoney } from '../utils/money';

// The bill shown on the Cart and Checkout screens, drawn to the client's design: an outline icon per
// charge, a playful italic line under each, and the amount to pay on a deeper lavender band.

const ICON = colors.primaryMid;
const INK = '#2A1650';

function Glyph({ children }: { children: React.ReactNode }) {
  return (
    <Svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke={ICON} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
}
const icons = {
  delivery: (
    <Glyph>
      <Circle cx={6} cy={17} r={2} />
      <Circle cx={18} cy={17} r={2} />
      <Path d="M8 17h5a6 6 0 0 1 5-5V7a2 2 0 0 0-2-2h-1" />
    </Glyph>
  ),
  packaging: (
    <Glyph>
      <Path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3" />
      <Path d="M12 12l8-4.5M12 12v9M12 12L4 7.5M16 5.25l-8 4.5" />
    </Glyph>
  ),
  gst: (
    <Glyph>
      <Path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2" />
      <Path d="M9 8h6M9 12h6M9 16h3" />
    </Glyph>
  ),
  coupon: (
    <Glyph>
      <Path d="M15 5v2M15 11v2M15 17v2" />
      <Path d="M5 5h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7a2 2 0 0 1 2-2" />
    </Glyph>
  ),
};

export function FlameIcon({ size = 18, color = colors.white }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 10.9c2.3-3.3.2-7.8-1-8.9 0 3.4-2.2 5.3-3.7 6.7C5.9 10.1 5 12.3 5 14.3 5 18 8.1 21 12 21s7-3 7-6.7c0-1.7-1.2-4.4-2.3-5.6-2.1 3.4-3.3 3.4-4.7 2.2z" />
    </Svg>
  );
}

interface Props {
  subtotal: number;
  fee: number;
  /** False while the server price is still loading, so a zero fee isn't called "Free" too early. */
  billReady: boolean;
  tax: number;
  toPay: number;
  coupon?: { code: string; amount: number } | null;
  style?: object;
}

export default function BillCard({ subtotal, fee, billReady, tax, toPay, coupon, style }: Props) {
  const freeDelivery = billReady && fee === 0;
  return (
    <View style={[styles.card, style]}>
      <Text style={styles.head}>Bill</Text>
      <View style={styles.rows}>
        <Row label="Item total" note="The main character of this bill. ✨" value={formatMoney(subtotal)} strong />
        <Row
          icon={icons.delivery}
          label="Delivery fee"
          note={freeDelivery ? 'Delivery fee? We don’t know her. 💅' : 'Getting it hot to your door. 🛵'}
          value={freeDelivery ? 'Free' : formatMoney(fee)}
          free={freeDelivery}
        />
        <Row icon={icons.packaging} label="Packaging fee" note="Packed with love, not extra charge! 📦💜" value="Free" free />
        <Row icon={icons.gst} label="GST" note="The boring-but-necessary bit. 😭" value={formatMoney(tax)} last={!coupon} />
        {!!coupon && (
          <Row icon={icons.coupon} label={`Coupon ${coupon.code}`} note="A little treat, on us. 🎁" value={`−${formatMoney(coupon.amount)}`} free last />
        )}
      </View>
      <View style={styles.payBand}>
        <Text style={styles.payLabel}>To pay</Text>
        <Text style={styles.payValue}>{formatMoney(toPay)}</Text>
      </View>
    </View>
  );
}

function Row({ icon, label, note, value, free, strong, last }: {
  icon?: React.ReactNode;
  label: string;
  note: string;
  value: string;
  free?: boolean;
  /** The item total: a little bigger, no icon. */
  strong?: boolean;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.rowLine]}>
      {!!icon && <View style={styles.iconBox}>{icon}</View>}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.label, strong && styles.labelStrong]} numberOfLines={1}>{label}</Text>
        <Text style={styles.note}>{note}</Text>
      </View>
      <Text style={[styles.value, strong && styles.valueStrong, free && styles.valueFree]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, borderColor: '#E4D4F7', backgroundColor: '#F8F1FE', overflow: 'hidden' },
  head: { paddingHorizontal: 16, paddingTop: 14, fontSize: 12, fontFamily: fonts.bodyExtraBold, letterSpacing: 2, textTransform: 'uppercase', color: INK },
  rows: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: '#EADCF8' },
  iconBox: { width: 34, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 15, fontFamily: fonts.bodyExtraBold, color: INK },
  labelStrong: { fontSize: 16 },
  note: { marginTop: 2, fontSize: 12, fontFamily: fonts.bodyMedium, fontStyle: 'italic', color: colors.primaryMid },
  value: { fontSize: 15, fontFamily: fonts.bodySemiBold, color: INK },
  valueStrong: { fontSize: 16, fontFamily: fonts.bodyExtraBold },
  valueFree: { fontFamily: fonts.bodyExtraBold, color: '#1F6B3A' },
  payBand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 15, backgroundColor: '#EFE3FC' },
  payLabel: { fontSize: 19, fontFamily: fonts.bodyExtraBold, color: INK },
  payValue: { fontSize: 21, fontFamily: fonts.bodyExtraBold, color: INK },
});
