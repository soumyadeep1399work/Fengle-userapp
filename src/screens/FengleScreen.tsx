import React, { useCallback, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts, radii } from '../theme';
import { displayOrderId, useOrders } from '../context/OrdersContext';
import { formatMoney } from '../utils/money';
import { usePullRefresh } from '../utils/usePullRefresh';
import BottomNavBar from '../components/BottomNavBar';

type Props = NativeStackScreenProps<RootStackParamList, 'Fengle'>;

// Layout and wording follow the design the client supplied for this tab.
const SCRIPT_LOGO = require('../../assets/fengle-script.png');
const BAG = require('../../assets/fengle-bag.webp');

const HEADER = colors.primary; // deep violet
const PAGE_TOP = '#EFE6FB'; // lavender, also the colour of the arch
const ICON_BG = '#E3D4F7';
const ICON = '#4B18A6';
const HEADING = '#1A1033';
const ARCH_HEIGHT = 40;

const ICON_PROPS = { width: 28, height: 28, viewBox: '0 0 24 24', fill: 'none', stroke: ICON, strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function CutleryIcon() {
  return (
    <Svg {...ICON_PROPS}>
      <Path d="M6 3v6a2.5 2.5 0 005 0V3M8.5 3v18M17 21V3c-2.2 1.4-3.2 4-3.2 7v3H17" />
    </Svg>
  );
}
function OfferIcon() {
  return (
    <Svg {...ICON_PROPS}>
      <Path d="M12 3l2.1 1.6 2.6-.1.9 2.5 2.1 1.5-.8 2.5.8 2.5-2.1 1.5-.9 2.5-2.6-.1L12 21l-2.1-1.6-2.6.1-.9-2.5-2.1-1.5.8-2.5-.8-2.5 2.1-1.5.9-2.5 2.6.1z" />
      <Circle cx={12} cy={12} r={3} />
    </Svg>
  );
}
function BoltIcon() {
  return (
    <Svg {...ICON_PROPS}>
      <Path d="M13 3L5 13.2h6L10 21l8-10.2h-6z" />
    </Svg>
  );
}
function ShieldIcon() {
  return (
    <Svg {...ICON_PROPS}>
      <Path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
      <Path d="M9 12l2 2 4-4" />
    </Svg>
  );
}

const ROWS: { Icon: () => React.JSX.Element; title: string; body: string }[] = [
  { Icon: CutleryIcon, title: 'Affordable Food Options', body: 'Delicious meals at great prices.' },
  { Icon: OfferIcon, title: 'Exclusive Fengle Offers', body: 'Special discounts only on Fengle.' },
  { Icon: BoltIcon, title: 'Save More on Every Order', body: 'Get instant savings and free delivery.' },
  { Icon: ShieldIcon, title: 'Trusted & Reliable', body: 'Safe payments and timely delivery.' },
];

const RECENT_SAVINGS = 3;

export default function FengleScreen({ navigation }: Props) {
  const { orders, refreshOrders } = useOrders();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refreshOrders();
    }, [refreshOrders])
  );
  const refresh = usePullRefresh(async () => {
    await refreshOrders();
  });

  // Savings come from orders that actually happened: not cancelled ones.
  const savings = useMemo(() => {
    let coupons = 0;
    let offers = 0;
    const saved: { id: string; date: string; amount: number }[] = [];
    for (const o of orders) {
      if (o.cancelled) continue;
      const amount = o.couponDiscount + o.offerSavings;
      if (amount <= 0) continue;
      coupons += o.couponDiscount;
      offers += o.offerSavings;
      saved.push({ id: o.id, date: o.placedDate, amount });
    }
    return { coupons, offers, total: coupons + offers, count: saved.length, recent: saved.slice(0, RECENT_SAVINGS) };
  }, [orders]);

  const breakdown =
    savings.total > 0
      ? [
          savings.coupons > 0 ? `${formatMoney(savings.coupons)} coupons` : null,
          savings.offers > 0 ? `${formatMoney(savings.offers)} dish offers` : null,
          `${savings.count} order${savings.count === 1 ? '' : 's'}`,
        ].filter(Boolean).join(' · ')
      : 'Use a coupon or a dish offer and your savings add up here.';

  return (
    <View style={styles.safe}>
      {/* The header is dark violet, so the phone's clock and battery icons turn white on this tab. */}
      <StatusBar style="light" />

      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => navigation.navigate('Home', undefined, { pop: true })} hitSlop={12} style={styles.back} accessibilityLabel="Back to Home">
            <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M19 12H5M11 6l-6 6 6 6" />
            </Svg>
          </Pressable>
          <Image source={SCRIPT_LOGO} style={styles.logo} resizeMode="contain" accessibilityLabel="Fengle" />
        </View>
      </View>

      {/* The lavender page rises into the violet header in an arch. */}
      <Svg width="100%" height={ARCH_HEIGHT} viewBox={`0 0 100 ${ARCH_HEIGHT}`} preserveAspectRatio="none" style={{ backgroundColor: PAGE_TOP }}>
        <Rect x={0} y={0} width={100} height={ARCH_HEIGHT} fill={HEADER} />
        <Path d={`M0 ${ARCH_HEIGHT} Q50 -${ARCH_HEIGHT * 0.7} 100 ${ARCH_HEIGHT} Z`} fill={PAGE_TOP} />
      </Svg>

      <LinearGradient colors={[PAGE_TOP, '#F7F2FE', '#FFFFFF']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} refreshControl={refresh}>
          <Image source={BAG} style={styles.bag} resizeMode="contain" accessibilityLabel="Fengle shopping bag" />
          <Text style={styles.title}>Why Choose Fengle?</Text>
          <Text style={styles.tagline}>Tasty food, great savings{'\n'}and a better delivery experience.</Text>

          <View style={styles.rows}>
            {ROWS.map(({ Icon, title, body }) => (
              <View key={title} style={styles.row}>
                <View style={styles.iconCircle}><Icon /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{title}</Text>
                  <Text style={styles.rowBody}>{body}</Text>
                </View>
              </View>
            ))}
          </View>

          <Pressable onPress={() => setOpen((v) => !v)} style={styles.savings}>
            <View style={{ flex: 1 }}>
              <Text style={styles.savingsLabel}>Your total savings on Fengle</Text>
              <Text style={styles.savingsValue}>{formatMoney(savings.total)}</Text>
              <Text style={styles.savingsNote}>{breakdown}</Text>
            </View>
            <Text style={[styles.chevron, open && { transform: [{ rotate: '90deg' }] }]}>›</Text>
          </Pressable>

          {open && (
            <View style={styles.detail}>
              {savings.recent.map((r) => (
                <View key={r.id} style={styles.recentRow}>
                  <Text style={styles.recentText}>Order #{displayOrderId(r.id)} · {r.date}</Text>
                  <Text style={styles.recentAmount}>Saved {formatMoney(r.amount)}</Text>
                </View>
              ))}
              {savings.recent.length === 0 && <Text style={styles.recentText}>No savings yet. Offers are waiting in the Offers tab.</Text>}
              <Pressable onPress={() => navigation.navigate('Coupons')} hitSlop={8}>
                <Text style={styles.detailLink}>See offers</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </LinearGradient>
      <BottomNavBar active="fengle" />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: { backgroundColor: HEADER },
  headerRow: { height: 76, alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute', left: 18, top: 0, bottom: 0, justifyContent: 'center' },
  logo: { width: 120, height: 66 },
  scroll: { paddingHorizontal: 22, paddingTop: 4, paddingBottom: 28 },
  bag: { alignSelf: 'center', width: 190, height: 183 },
  title: { marginTop: 6, textAlign: 'center', fontFamily: fonts.heading, fontSize: 27, color: HEADING, letterSpacing: -0.6 },
  tagline: { marginTop: 6, textAlign: 'center', fontSize: 15, lineHeight: 22, fontFamily: fonts.bodyMedium, color: colors.ink },
  rows: { marginTop: 18, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 7 },
  iconCircle: { width: 58, height: 58, borderRadius: 29, backgroundColor: ICON_BG, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 16.5, fontFamily: fonts.bodyExtraBold, color: HEADING },
  rowBody: { marginTop: 2, fontSize: 13.5, lineHeight: 19, fontFamily: fonts.bodyMedium, color: colors.ink },
  savings: { marginTop: 18, flexDirection: 'row', alignItems: 'center', padding: 18, paddingHorizontal: 20, borderRadius: 22, backgroundColor: '#E9DEFA' },
  savingsLabel: { fontSize: 15, fontFamily: fonts.bodyBold, color: colors.primaryMid },
  savingsValue: { marginTop: 2, fontFamily: fonts.heading, fontSize: 40, lineHeight: 46, color: '#1E1530', letterSpacing: -1 },
  savingsNote: { marginTop: 2, fontSize: 12.5, fontFamily: fonts.bodyMedium, color: '#5E5560' },
  chevron: { fontSize: 32, lineHeight: 34, fontFamily: fonts.bodyBold, color: colors.primaryMid, paddingLeft: 8 },
  detail: { marginTop: 10, padding: 14, borderRadius: radii.md, backgroundColor: colors.white, borderWidth: 1.5, borderColor: '#DCCBF5', gap: 8 },
  recentRow: { flexDirection: 'row', justifyContent: 'space-between' },
  recentText: { fontSize: 12.5, color: colors.bodyMuted },
  recentAmount: { fontSize: 12.5, fontFamily: fonts.bodyExtraBold, color: colors.veg },
  detailLink: { marginTop: 2, fontSize: 13, fontFamily: fonts.bodyBold, color: colors.primaryMid, textDecorationLine: 'underline' },
});
