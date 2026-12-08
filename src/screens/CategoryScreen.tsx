import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ItemDetailSheet from '../components/ItemDetailSheet';
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts } from '../theme';
import { Category, CategorySection, Item } from '../types';
import { findCategory } from '../data/catalogStore';
import { LocationError, useCatalog } from '../context/CatalogContext';
import { useAddresses } from '../context/AddressContext';
import { useCart } from '../context/CartContext';
import { usePreferences } from '../context/PreferencesContext';
import ItemRow from '../components/ItemRow';
import { BackChevronIcon } from '../components/Icons';
import FloatingCartBar from '../components/FloatingCartBar';
import PrimaryButton from '../components/PrimaryButton';
import { usePullRefresh } from '../utils/usePullRefresh';

type Props = NativeStackScreenProps<RootStackParamList, 'Category'>;

const MENU_POLL_MS = 8000;

export default function CategoryScreen({ navigation, route }: Props) {
  const { categoryId } = route.params;
  const { fetchCategory } = useCatalog();
  const { refreshAddresses } = useAddresses();
  const { vegOnly, toggleVeg } = usePreferences();
  const { cart, requestAdd, incrementItem, decrementItem, itemCount, subtotal } = useCart();
  const [openItem, setOpenItem] = useState<Item | null>(null);
  const closeItem = useCallback(() => setOpenItem(null), []);
  const insets = useSafeAreaInsets();

  // The categories list (already loaded for Home) gives the header instantly.
  const [category, setCategory] = useState<Category | undefined>(() => findCategory(categoryId));
  const [sections, setSections] = useState<CategorySection[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [errorKind, setErrorKind] = useState<'generic' | 'none' | 'failed'>('generic');

  // fetchCategory changes when the delivery address changes (or finishes
  // loading), so switching address reloads what's available.
  // `silent` is the background re-read: no spinner, and a failure just keeps what is on screen.
  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setStatus('loading');
      setError('');
    }
    try {
      const detail = await fetchCategory(categoryId);
      setCategory(detail.category);
      setSections(detail.sections);
      setStatus('ready');
    } catch (e) {
      if (silent) return;
      // Still fetching the saved address: stay in "loading"; this runs again once it arrives.
      if (e instanceof LocationError) {
        if (e.kind === 'loading') return;
        setErrorKind(e.kind);
      } else {
        setErrorKind('generic');
      }
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      setStatus('error');
    }
  }, [fetchCategory, categoryId]);

  useEffect(() => {
    load();
  }, [load]);

  // A kitchen can switch off a dish or go offline at any moment, so while this menu is on screen it is re-read every few
  // seconds (and right away when the app comes back to the front), and the faded rows follow within seconds.
  const focused = useIsFocused();
  const firstFocus = useRef(true);
  useEffect(() => {
    if (!focused) return;
    if (firstFocus.current) firstFocus.current = false;
    else load(true);
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') load(true);
    }, MENU_POLL_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && load(true));
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [focused, load]);

  const refresh = usePullRefresh(() => load());

  // Every dish listed is faded: nothing here can be ordered at the moment.
  const allDown = sections.length > 0 && sections.every((sec) => sec.items.every((i) => !i.available));
  // ...and none of them is served in this area at all (as opposed to a kitchen being offline or closed).
  const noneInArea = allDown && sections.every((sec) => sec.items.every((i) => i.unavailableReason === 'out_of_area'));

  const visibleSections = useMemo(
    () =>
      sections
        .map((s) => ({ name: s.name, items: s.items.filter((i) => !vegOnly || i.veg) }))
        .filter((s) => s.items.length > 0),
    [sections, vegOnly]
  );

  const subtitle = category
    ? [category.blurb, category.prep, category.min ? `min ₹${category.min}` : ''].filter(Boolean).join(' · ')
    : '';

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.hero}>
        <LinearGradient colors={[colors.primaryMid, colors.primary]} style={StyleSheet.absoluteFill} />
        <Pressable onPress={() => navigation.goBack()} style={[styles.backBtn, { top: insets.top + 16 }]}>
          <BackChevronIcon />
        </Pressable>
        <View style={styles.heroText}>
          <Text style={styles.heroTitle}>{category?.name ?? 'Menu'}</Text>
          {!!subtitle && <Text style={styles.heroSubtitle}>{subtitle}</Text>}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        <Pressable onPress={toggleVeg} style={[styles.vegChip, vegOnly && styles.vegChipOn]}>
          <View style={[styles.vegDot, vegOnly && styles.vegDotOn]} />
          <Text style={styles.vegLabel}>Veg only</Text>
        </Pressable>
        {sections.map((s) => (
          <View key={s.name} style={styles.sectionChip}>
            <Text style={styles.sectionChipLabel}>{s.name}</Text>
          </View>
        ))}
      </ScrollView>

      {status === 'loading' && (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {status === 'error' && (
        <View style={styles.center}>
          <Text style={styles.message}>{error}</Text>
          {errorKind === 'none' ? (
            <PrimaryButton
              label="Add address"
              onPress={() => navigation.navigate('AddAddress', { firstTime: true })}
              height={46}
              style={styles.retryBtn}
            />
          ) : (
            <PrimaryButton
              label="Try again"
              onPress={() => {
                if (errorKind === 'failed') refreshAddresses();
                load();
              }}
              height={46}
              style={styles.retryBtn}
            />
          )}
        </View>
      )}

      {status === 'ready' && (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.list, { paddingBottom: 110 + insets.bottom }]} refreshControl={refresh}>
          {allDown && (
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>{noneInArea ? 'Currently unavailable in your area' : 'Currently unavailable'}</Text>
              <Text style={styles.noticeBody}>{noneInArea ? 'We don’t deliver these dishes to you yet.' : 'Please check after some time.'}</Text>
            </View>
          )}
          {sections.length === 0 && (
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>Coming soon</Text>
              <Text style={styles.noticeBody}>We’re adding dishes to this category. Please check back soon.</Text>
            </View>
          )}
          {sections.length > 0 && visibleSections.length === 0 && (
            <Text style={styles.message}>No vegetarian dishes here right now.</Text>
          )}
          {visibleSections.map((sec) => (
            <View key={sec.name} style={{ marginTop: 14 }}>
              <Text style={styles.sectionTitle}>{sec.name}</Text>
              {sec.items.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  qty={cart.items[item.id] ?? 0}
                  onAdd={() => requestAdd(item)}
                  onIncrement={() => incrementItem(item.id)}
                  onDecrement={() => decrementItem(item.id)}
                  onOpen={() => setOpenItem(item)}
                />
              ))}
            </View>
          ))}
        </ScrollView>
      )}


      <FloatingCartBar itemCount={itemCount} subtotal={subtotal} bottom={insets.bottom + 20} />
      <ItemDetailSheet
        item={openItem}
        qty={openItem ? cart.items[openItem.id] ?? 0 : 0}
        onAdd={() => openItem && requestAdd(openItem)}
        onIncrement={() => openItem && incrementItem(openItem.id)}
        onDecrement={() => openItem && decrementItem(openItem.id)}
        onClose={closeItem}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  hero: { height: 170, position: 'relative', backgroundColor: colors.primary },
  backBtn: {
    position: 'absolute', left: 16, width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center',
  },
  heroText: { position: 'absolute', left: 18, right: 18, bottom: 14 },
  heroTitle: { fontFamily: fonts.heading, fontSize: 25, color: colors.surfaceCream, letterSpacing: -0.7 },
  heroSubtitle: { marginTop: 3, fontSize: 12.5, color: 'rgba(255,248,244,0.85)' },
  filterRow: { flexGrow: 0, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.borderAlt },
  vegChip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 10, borderRadius: 99, borderWidth: 1, borderColor: colors.border },
  vegChipOn: { borderColor: colors.veg, backgroundColor: colors.vegTintBg },
  vegDot: { width: 5, height: 5, borderRadius: 3 },
  vegDotOn: { backgroundColor: colors.veg },
  vegLabel: { fontSize: 11.5, fontFamily: fonts.bodyExtraBold, color: colors.veg },
  sectionChip: { height: 28, paddingHorizontal: 12, borderRadius: 99, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  sectionChipLabel: { fontSize: 11.5, fontFamily: fonts.bodyBold, color: colors.primaryMid },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  message: { marginTop: 24, fontSize: 13.5, lineHeight: 20, color: colors.bodyMuted, textAlign: 'center' },
  notice: { marginTop: 14, padding: 14, borderRadius: 14, backgroundColor: colors.greyChipBg, alignItems: 'center' },
  noticeTitle: { fontSize: 14, fontFamily: fonts.bodyExtraBold, color: colors.ink },
  noticeBody: { marginTop: 2, fontSize: 12.5, fontFamily: fonts.bodyMedium, color: colors.bodyMuted },
  retryBtn: { marginTop: 14, alignSelf: 'stretch' },
  list: { paddingHorizontal: 16, paddingBottom: 110 },
  sectionTitle: { fontSize: 11, fontFamily: fonts.bodyBold, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight, marginBottom: 4 },
});
