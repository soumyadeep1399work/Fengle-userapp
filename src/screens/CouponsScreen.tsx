import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts, radii } from '../theme';
import { Coupon, Item } from '../types';
import { fetchDealItems } from '../api/catalog';
import { registerItems } from '../data/catalogStore';
import { useCatalog } from '../context/CatalogContext';
import PriceTag from '../components/PriceTag';
import { fetchMyCoupons } from '../api/coupons';
import { formatMoney } from '../utils/money';
import { discountLabel } from '../utils/coupon';
import { formatFullDate } from '../utils/time';
import { useCart } from '../context/CartContext';
import BottomNavBar from '../components/BottomNavBar';
import PrimaryButton from '../components/PrimaryButton';
import { usePullRefresh } from '../utils/usePullRefresh';

type Props = NativeStackScreenProps<RootStackParamList, 'Coupons'>;

export default function CouponsScreen({ navigation }: Props) {
  const { couponCode, applyCoupon, itemCount, subtotal, requestAdd } = useCart();
  const { location } = useCatalog();
  const [deals, setDeals] = useState<Item[]>([]);
  const [openTerms, setOpenTerms] = useState<string | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setStatus('loading');
    if (location) {
      fetchDealItems(location).then((found) => {
        registerItems(found);
        setDeals(found);
      });
    } else {
      setDeals([]);
    }
    try {
      setCoupons(await fetchMyCoupons());
      setStatus('ready');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      setStatus('error');
    }
  }, [location]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = usePullRefresh(load);

  async function handleApply(c: Coupon) {
    applyCoupon(c.code);
    if (itemCount > 0) {
      Alert.alert('Offer selected', `${c.code} will be applied at checkout.`, [
        { text: 'Keep browsing', style: 'cancel' },
        { text: 'Go to cart', onPress: () => navigation.navigate('Cart', undefined, { pop: true }) },
      ]);
    } else {
      Alert.alert('Offer selected', 'It’ll be applied when you check out.');
    }
  }

  async function handleCopy(c: Coupon) {
    await Clipboard.setStringAsync(c.code);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.title}>Offers</Text>

      {status === 'loading' && <ActivityIndicator style={styles.state} color={colors.primary} />}

      {status === 'error' && (
        <View style={styles.state}>
          <Text style={styles.stateText}>{error}</Text>
          <PrimaryButton label="Try again" onPress={load} height={44} style={{ marginTop: 12 }} />
        </View>
      )}

      {status === 'ready' && (
        <ScrollView contentContainerStyle={styles.scroll} style={{ flex: 1 }} refreshControl={refresh}>
          <Text style={styles.sectionHead}>Discount coupons</Text>
          {coupons.length === 0 && <Text style={styles.emptyText}>No coupons for you right now. Check back soon.</Text>}
          {coupons.map((c) => {
            const isApplied = couponCode === c.code;
            return (
              <View key={c.id} style={styles.card}>
                <View style={styles.cardTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.discount}>{discountLabel(c)}</Text>
                    <Text style={styles.cardTitle}>{c.title}</Text>
                  </View>
                  <Pressable onPress={() => handleCopy(c)} style={styles.codeChip}>
                    <Text style={styles.codeChipLabel}>{c.code}</Text>
                  </Pressable>
                </View>
                {!!c.description && <Text style={styles.desc}>{c.description}</Text>}
                <View style={styles.metaRow}>
                  {c.minOrderValue > 0 && <Text style={styles.meta}>Min order {formatMoney(c.minOrderValue)}</Text>}
                  {!!c.validUntil && <Text style={styles.meta}>Valid till {formatFullDate(c.validUntil)}</Text>}
                </View>
                {!c.alreadyUsed && itemCount > 0 && c.minOrderValue > subtotal && (
                  <Text style={styles.shortfall}>Add {formatMoney(c.minOrderValue - subtotal)} more to your cart to use this.</Text>
                )}
                <Pressable onPress={() => setOpenTerms(openTerms === c.id ? null : c.id)} hitSlop={6} style={styles.termsToggle}>
                  <Text style={styles.termsToggleLabel}>{openTerms === c.id ? 'Hide terms & conditions' : 'Terms & conditions'}</Text>
                </Pressable>
                {openTerms === c.id && (
                  <View style={styles.termsBox}>
                    {termsFor(c).map((t, i) => (
                      <Text key={i} style={styles.termsLine}>•  {t}</Text>
                    ))}
                  </View>
                )}
                {c.alreadyUsed ? (
                  <Text style={styles.usedLabel}>Already used</Text>
                ) : (
                  <PrimaryButton
                    label={isApplied ? 'Applied' : 'Apply'}
                    onPress={() => handleApply(c)}
                    disabled={isApplied}
                    variant={isApplied ? 'outline' : 'solid'}
                    height={42}
                    style={{ marginTop: 12 }}
                  />
                )}
              </View>
            );
          })}

          {deals.length > 0 && (
            <>
              <Text style={styles.sectionHead}>Special deals</Text>
              {deals.map((item) => (
                <View key={item.id} style={styles.dealRow}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.dealName} numberOfLines={1}>{item.name}</Text>
                    <Text style={styles.dealDesc} numberOfLines={1}>{item.portion ? `${item.portion} · ${item.desc}` : item.desc}</Text>
                    <View style={{ marginTop: 6 }}>
                      <PriceTag price={item.price} offerPrice={item.offerPrice} style={styles.dealPrice} />
                    </View>
                  </View>
                  <Pressable onPress={() => requestAdd(item)} style={styles.dealAdd}>
                    <Text style={styles.dealAddLabel}>ADD</Text>
                  </Pressable>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}
      <BottomNavBar active="offers" />
    </SafeAreaView>
  );
}

/** Terms shown under each offer: what the app knows about it, plus anything the admin wrote. */
function termsFor(c: Coupon): string[] {
  const t: string[] = [];
  if (c.terms) t.push(...c.terms.split('\n').map((l) => l.trim()).filter(Boolean));
  t.push(c.minOrderValue > 0 ? `Valid on orders of ${formatMoney(c.minOrderValue)} or more (food total, before delivery and taxes).` : 'No minimum order.');
  if (c.discountType === 'percent' && c.maxDiscountAmount) t.push(`The discount is capped at ${formatMoney(c.maxDiscountAmount)} per order.`);
  t.push(c.validUntil ? `Valid till ${formatFullDate(c.validUntil)}.` : 'No expiry date set.');
  t.push('One offer can be used per order, and it can’t be exchanged for cash.');
  return t;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  title: { paddingHorizontal: 18, paddingTop: 20, paddingBottom: 10, fontFamily: fonts.heading, fontSize: 22, color: colors.ink },
  state: { marginTop: 60, paddingHorizontal: 24, alignItems: 'center' },
  stateText: { fontSize: 13.5, lineHeight: 20, color: colors.bodyMuted, textAlign: 'center' },
  scroll: { paddingHorizontal: 18, paddingBottom: 24, gap: 14 },
  card: { padding: 16, borderRadius: radii.md, borderWidth: 1, borderColor: colors.borderAlt, borderStyle: 'dashed' },
  cardTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  discount: { fontSize: 15.5, fontFamily: fonts.bodyExtraBold, color: colors.primary },
  cardTitle: { marginTop: 2, fontSize: 12.5, color: colors.bodyMuted },
  codeChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: colors.surfaceCream2 },
  codeChipLabel: { fontSize: 12, fontFamily: fonts.bodyExtraBold, color: colors.ink, letterSpacing: 0.5 },
  desc: { marginTop: 10, fontSize: 12, lineHeight: 17, color: colors.mutedLight },
  metaRow: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  meta: { fontSize: 11, color: colors.mutedLight },
  sectionHead: { marginTop: 4, fontSize: 11, fontFamily: fonts.bodyBold, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  emptyText: { fontSize: 13, color: colors.bodyMuted },
  dealRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radii.md, borderWidth: 1, borderColor: colors.borderAlt },
  dealName: { fontSize: 14, fontFamily: fonts.bodyBold, color: colors.ink },
  dealDesc: { marginTop: 2, fontSize: 11, color: colors.mutedLight },
  dealPrice: { fontSize: 14.5, fontFamily: fonts.bodyExtraBold, color: colors.ink },
  dealAdd: { height: 30, paddingHorizontal: 18, borderRadius: 99, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  dealAddLabel: { fontSize: 12, fontFamily: fonts.bodyExtraBold, letterSpacing: 0.6, color: '#FFF' },
  shortfall: { marginTop: 8, fontSize: 11.5, fontFamily: fonts.bodyBold, color: colors.primaryMid },
  termsToggle: { marginTop: 10, alignSelf: 'flex-start' },
  termsToggleLabel: { fontSize: 11.5, fontFamily: fonts.bodyBold, color: colors.primaryMid, textDecorationLine: 'underline' },
  termsBox: { marginTop: 6, padding: 10, borderRadius: 10, backgroundColor: colors.surfaceCream2, gap: 4 },
  termsLine: { fontSize: 11, lineHeight: 16, color: colors.bodyMuted },
  usedLabel: { marginTop: 12, fontSize: 12, fontFamily: fonts.bodyBold, color: colors.mutedLight },
});
