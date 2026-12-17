import React, { useCallback, useEffect, useRef, useState } from 'react';
import ItemDetailSheet from '../components/ItemDetailSheet';
import { Item } from '../types';
import { ActivityIndicator, Animated, AppState, Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts, radii, spacing } from '../theme';
import { useCatalog } from '../context/CatalogContext';
import { useFavorites } from '../context/FavoritesContext';
import { useCart } from '../context/CartContext';
import { usePreferences } from '../context/PreferencesContext';
import { useAddresses } from '../context/AddressContext';
import { initialsOf, useProfile } from '../context/ProfileContext';
import { PinIcon, SearchIcon, HeartIcon, StarIcon, ArrowRightIcon, NavAccountIcon } from '../components/Icons';
import BottomNavBar, { BOTTOM_NAV_BASE_HEIGHT } from '../components/BottomNavBar';
import FloatingCartBar from '../components/FloatingCartBar';
import ActiveOrderBar from '../components/ActiveOrderBar';
import BrandFooter from '../components/BrandFooter';
import HomeHero, { heroSizes } from '../components/HomeHero';
import { fetchHomeBanners, HomeBanner } from '../api/banners';
import CategoryImage from '../components/CategoryImage';
import PriceTag from '../components/PriceTag';
import { ClubbingCard, ClubbingSheet, useClubCombos } from '../components/ClubbingInfo';
import { imageSource } from '../utils/images';
import { usePullRefresh } from '../utils/usePullRefresh';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

// How many categories the Home row shows before the "View all" circle.
const HOME_CATEGORY_COUNT = 10;

// The address line in the header is cut to a fixed length so it never runs under the profile circle.
const ADDRESS_MAX_CHARS = 24;
function shortAddress(text: string): string {
  const t = text.trim();
  return t.length > ADDRESS_MAX_CHARS ? `${t.slice(0, ADDRESS_MAX_CHARS).trimEnd()}…` : t;
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function HomeScreen({ navigation }: Props) {
  const { cart, itemCount, subtotal, requestAdd, incrementItem, decrementItem } = useCart();
  const [openItem, setOpenItem] = useState<Item | null>(null);
  const closeItem = useCallback(() => setOpenItem(null), []);
  const { vegOnly, toggleVeg } = usePreferences();
  const { deliveryTarget, addresses, loaded, loadFailed, refreshAddresses } = useAddresses();
  const { profile, refreshProfile } = useProfile();
  const { isFavorite, toggleFavorite, refreshFavorites } = useFavorites();
  const insets = useSafeAreaInsets();

  const noAddress = loaded && addresses.length === 0;
  const firstName = profile?.name?.trim().split(/\s+/)[0];

  // A brand-new account has no address, and the catalog is location-based, so
  // ask for one right away (once per session; the card below covers a dismissal).
  const promptedRef = useRef(false);
  useEffect(() => {
    if (noAddress && !promptedRef.current) {
      promptedRef.current = true;
      navigation.navigate('AddAddress', { firstTime: true });
    }
  }, [noAddress, navigation]);

  function handleDeliverToPress() {
    if (loadFailed) refreshAddresses();
    else if (noAddress) navigation.navigate('AddAddress', { firstTime: true });
    else navigation.navigate('Addresses');
  }

  const deliverLabel = deliveryTarget ? `Deliver to · ${deliveryTarget.label}` : 'Deliver to';
  const deliverValue = deliveryTarget
    ? shortAddress(deliveryTarget.area)
    : loadFailed
      ? 'Couldn’t load · tap to retry'
      : noAddress
        ? 'Add delivery address'
        : 'Loading…';
  const { categories, categoriesStatus, reloadCategories, refreshCategoriesQuietly, popularPicks, fetchCategory } = useCatalog();

  // Which categories can be ordered right now changes as kitchens go on and offline, so keep it fresh while Home is open.
  const homeFocused = useIsFocused();
  useEffect(() => {
    if (!homeFocused) return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refreshCategoriesQuietly();
    }, 20000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refreshCategoriesQuietly());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [homeFocused, refreshCategoriesQuietly]);
  // The admin's animated banner behind the address and search bar. Read whenever Home comes into view (cheap, cached a minute);
  // when nothing is live the top of Home is the plain header.
  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const loadBanners = useCallback(() => fetchHomeBanners().then(setBanners), []);
  useEffect(() => {
    if (homeFocused) loadBanners();
  }, [homeFocused, loadBanners]);
  const hero = banners.length > 0;
  const scrollY = useRef(new Animated.Value(0)).current;
  const [overlayHeight, setOverlayHeight] = useState(126);
  const { width: screenWidth } = useWindowDimensions();
  const { mediaHeight, range } = heroSizes(screenWidth, insets.top, overlayHeight);
  // Banner + categories block height, measured; the list starts below it and scrolls underneath as the block slides up.
  const [heroBlockHeight, setHeroBlockHeight] = useState(mediaHeight + 118);
  const lift = scrollY.interpolate({ inputRange: [0, range], outputRange: [0, -range], extrapolate: 'clamp' });
  // Natively driven: only transforms and opacity follow the scroll, nothing is re-laid out (that caused a flicker).
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true });

  async function openBanner(banner: HomeBanner) {
    const action = banner.action;
    if (action.type === 'offers') navigation.navigate('Coupons');
    else if (action.type === 'category') navigation.navigate('Category', { categoryId: action.categoryId });
    else if (action.type === 'item' && !action.categoryId) {
      // Older server answer without the dish's category: only dishes already on Home can be opened.
      const known = popularPicks.find((p) => p.item.id === action.itemId)?.item;
      if (known) setOpenItem(known);
    } else if (action.type === 'item' && action.categoryId) {
      // Opens the dish's sheet right here when it can be found in its category; otherwise the category itself.
      const categoryId = action.categoryId;
      try {
        const { sections } = await fetchCategory(categoryId);
        const found = sections.flatMap((s) => s.items).find((i) => i.id === action.itemId);
        if (found) setOpenItem(found);
        else navigation.navigate('Category', { categoryId });
      } catch {
        navigation.navigate('Category', { categoryId });
      }
    }
  }

  const refresh = usePullRefresh(() =>
    Promise.all([reloadCategories(), refreshAddresses(), refreshProfile(), refreshFavorites(), loadBanners()]),
  );
  const popular = popularPicks.filter((p) => !vegOnly || p.item.veg);
  // The banner and the clubbing card only point at categories that can be ordered right now.
  const orderable = categories.filter((c) => c.available);
  const firstCategoryId = orderable[0]?.id ?? categories[0]?.id;
  const clubCombos = useClubCombos(orderable);
  const [clubSheetOpen, setClubSheetOpen] = useState(false);

  // The address row and search bar: on the banner (white text) when one is live, otherwise in the plain header.
  const topBlock = (onBanner: boolean) => (
    <>
      <View style={styles.headerTop}>
        <Pressable onPress={handleDeliverToPress} style={styles.deliverTo}>
          <View style={[styles.pinCircle, onBanner && styles.pinCircleOnBanner]}>
            <PinIcon />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.deliverLabel, onBanner && styles.onBannerSoft]} numberOfLines={1}>{deliverLabel}</Text>
            <View style={styles.deliverValueRow}>
              <Text style={[styles.deliverValue, onBanner && styles.onBannerText]} numberOfLines={1} ellipsizeMode="tail">{deliverValue}</Text>
              <Text style={[styles.chevronDown, onBanner && styles.onBannerText]}>⌄</Text>
            </View>
          </View>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Account')} style={styles.avatar}>
          {profile?.name ? (
            <Text style={styles.avatarLabel}>{initialsOf(profile.name)}</Text>
          ) : (
            <NavAccountIcon size={18} color={colors.surfaceCream2} />
          )}
        </Pressable>
      </View>

      <View style={styles.searchRow}>
        <Pressable onPress={() => navigation.navigate('Search')} style={styles.searchBar}>
          <SearchIcon />
          <Text style={styles.searchPlaceholder} numberOfLines={1}>Search dishes — dosa, ilish, biryani</Text>
        </Pressable>
        <Pressable onPress={toggleVeg} style={[styles.vegChip, vegOnly && styles.vegChipOn]}>
          <View style={[styles.vegBox, vegOnly && styles.vegBoxOn]} />
          <Text style={styles.vegLabel}>Veg</Text>
        </Pressable>
      </View>
    </>
  );

  // Categories stay in place; only what is below them scrolls.
  const chips = categories.length > 0 && (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
      {categories.slice(0, HOME_CATEGORY_COUNT).map((c, i) => (
        <Pressable key={c.id} onPress={() => navigation.navigate('Category', { categoryId: c.id })} style={[styles.chipItem, !c.available && styles.chipUnavailable]}>
          <CategoryImage uri={c.img} name={c.name} tintIndex={i} imageWidth={200} letterSize={17} style={styles.chipCircle} />
          <Text style={styles.chipLabel} numberOfLines={2}>{c.name}</Text>
        </Pressable>
      ))}
      <Pressable onPress={() => navigation.navigate('AllCategories')} style={styles.chipItem}>
        <View style={[styles.chipCircle, styles.viewAllCircle]}>
          <ArrowRightIcon size={22} color={colors.primaryMid} />
        </View>
        <Text style={[styles.chipLabel, { color: colors.primaryMid }]}>View all</Text>
      </Pressable>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safe} edges={hero ? [] : ['top']}>
      {hero && homeFocused && <StatusBar style="light" />}
      {!hero && (
        <View style={styles.header}>
          {topBlock(false)}

          <View style={styles.greetWrap}>
            <Text style={styles.greetSmall}>{greeting()}{firstName ? `, ${firstName}` : ''}</Text>
            <Text style={styles.greetBig}>What are you craving?</Text>
          </View>

          {chips}
        </View>
      )}

      <Animated.ScrollView
        contentContainerStyle={[styles.scroll, hero && { paddingTop: heroBlockHeight + 12 }]}
        style={{ flex: 1 }}
        refreshControl={hero ? React.cloneElement(refresh, { progressViewOffset: heroBlockHeight }) : refresh}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {noAddress && (
          <Pressable onPress={() => navigation.navigate('AddAddress', { firstTime: true })} style={styles.noAddrCard}>
            <Text style={styles.noAddrTitle}>Add your delivery address</Text>
            <Text style={styles.noAddrBody}>We’ll show the kitchens that can reach you.</Text>
          </Pressable>
        )}

        {categoriesStatus === 'loading' && categories.length === 0 && (
          <ActivityIndicator style={styles.catalogLoader} color={colors.primary} />
        )}
        {categoriesStatus === 'error' && categories.length === 0 && (
          <Pressable onPress={reloadCategories} style={styles.catalogMessage}>
            <Text style={styles.catalogMessageTitle}>Couldn’t load the menu</Text>
            <Text style={styles.catalogMessageBody}>Check your connection and tap to try again.</Text>
          </Pressable>
        )}
        {categoriesStatus === 'ready' && categories.length === 0 && (
          <View style={styles.catalogMessage}>
            <Text style={styles.catalogMessageTitle}>No kitchens available yet</Text>
            <Text style={styles.catalogMessageBody}>Please check back soon.</Text>
          </View>
        )}

        {popular.length > 0 && (
          <>
            <View style={styles.sectionHeadRow}>
              <Text style={styles.sectionHead}>Popular picks</Text>
              <Pressable onPress={() => firstCategoryId && navigation.navigate('Category', { categoryId: firstCategoryId })}>
                <Text style={styles.viewAll}>View all</Text>
              </Pressable>
            </View>

            <View style={styles.picksList}>
              {popular.map((p) => {
                const item = p.item;
                return (
                  <Pressable key={item.id} onPress={() => setOpenItem(item)} style={[styles.pickRow, !item.available && styles.pickRowDown]}>
                    <View style={styles.pickImageWrap}>
                      {item.imageUrl ? (
                        <Image source={imageSource(item.imageUrl, 300)} style={StyleSheet.absoluteFill as any} />
                      ) : (
                        <LinearGradient colors={['#EEE4FA', '#D2BEEF']} style={StyleSheet.absoluteFill} />
                      )}
                    </View>
                    <View style={styles.pickInfo}>
                      <View style={styles.pickTopRow}>
                        <View style={styles.pickBadge}>
                          <Text style={styles.pickBadgeLabel} numberOfLines={1}>{p.categoryName}</Text>
                        </View>
                        <Pressable onPress={() => toggleFavorite(item)} hitSlop={8}>
                          <HeartIcon filled={isFavorite(item.id)} color={isFavorite(item.id) ? colors.conflictRed : colors.primaryMid} />
                        </Pressable>
                      </View>
                      <Text style={styles.pickName} numberOfLines={1}>{item.name}</Text>
                      <Text style={styles.pickDesc} numberOfLines={1}>{item.portion ? `${item.portion} · ${item.desc}` : item.desc}</Text>
                      {item.avgRating != null && (
                        <View style={styles.pickRatingRow}>
                          <StarIcon size={11} filled color={colors.gold} />
                          <Text style={styles.pickRatingText}>{item.avgRating.toFixed(1)} ({item.ratingCount})</Text>
                        </View>
                      )}
                      <View style={styles.pickBottomRow}>
                        <PriceTag price={item.price} offerPrice={item.offerPrice} style={styles.pickPrice} />
                        {item.available ? (
                          <Pressable onPress={() => requestAdd(item)} style={styles.pickAddBtn}>
                            <Text style={styles.pickAddLabel}>ADD</Text>
                          </Pressable>
                        ) : (
                          <Text style={styles.pickDownLabel}>Currently unavailable</Text>
                        )}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        <ClubbingCard combos={clubCombos} onPress={() => setClubSheetOpen(true)} />

        <BrandFooter />
      </Animated.ScrollView>

      {/* The banner and the categories sit over the top of the list and slide up together as it scrolls; the address and
          search bar stay pinned (see HomeHero). Drawn after the list so it stays on top. */}
      {hero && (
        <Animated.View
          style={[styles.heroBlock, { transform: [{ translateY: lift }] }]}
          onLayout={(e) => setHeroBlockHeight(Math.ceil(e.nativeEvent.layout.height))}
          pointerEvents="box-none"
        >
          <HomeHero
            banners={banners}
            scrollY={scrollY}
            topInset={insets.top}
            overlayHeight={overlayHeight}
            mediaHeight={mediaHeight}
            range={range}
            active={homeFocused}
            onPressBanner={openBanner}
          >
            <View style={styles.heroOverlay} onLayout={(e) => setOverlayHeight(Math.ceil(e.nativeEvent.layout.height))}>
              {topBlock(true)}
            </View>
          </HomeHero>
          <View style={[styles.header, styles.headerUnderHero]}>{chips}</View>
        </Animated.View>
      )}

      <FloatingCartBar itemCount={itemCount} subtotal={subtotal} bottom={BOTTOM_NAV_BASE_HEIGHT + insets.bottom + 16} />
      {/* Sits just above the cart pill when there is one, otherwise in its place. */}
      <ActiveOrderBar bottom={BOTTOM_NAV_BASE_HEIGHT + insets.bottom + 16 + (itemCount > 0 ? 56 + 10 : 0)} />

      <ClubbingSheet
        visible={clubSheetOpen}
        combos={clubCombos}
        onClose={() => setClubSheetOpen(false)}
        onOpenCategory={(id) => navigation.navigate('Category', { categoryId: id })}
      />

      <BottomNavBar active="home" />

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
  header: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  // On the banner: the address and search block, then the categories in a plain header underneath.
  heroOverlay: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 14 },
  headerUnderHero: { paddingTop: 0, backgroundColor: colors.surface },
  heroBlock: { position: 'absolute', top: 0, left: 0, right: 0 },
  pinCircleOnBanner: { backgroundColor: 'rgba(255,255,255,0.9)' },
  onBannerText: { color: '#FFF' },
  onBannerSoft: { color: 'rgba(255,255,255,0.82)' },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  deliverTo: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1, minWidth: 0, marginRight: 14 },
  pinCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  deliverLabel: { fontSize: 10, fontFamily: fonts.bodyBold, letterSpacing: 0.9, textTransform: 'uppercase', color: colors.addressMuted },
  deliverValueRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
  deliverValue: { fontSize: 14.5, fontFamily: fonts.bodyExtraBold, color: colors.ink, flexShrink: 1 },
  chevronDown: { fontSize: 10, color: colors.mutedLight },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryMid, alignItems: 'center', justifyContent: 'center' },
  avatarLabel: { fontSize: 12.5, fontFamily: fonts.bodyExtraBold, color: '#FFFFFF' },
  searchRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  searchBar: { flex: 1, height: 46, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderAlt, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  searchPlaceholder: { fontSize: 12.5, color: colors.faint, flexShrink: 1 },
  vegChip: { height: 46, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderAlt, flexDirection: 'row', alignItems: 'center', gap: 6 },
  vegChipOn: { borderColor: colors.veg, backgroundColor: colors.vegTintBg },
  vegBox: { width: 13, height: 13, borderRadius: 3, borderWidth: 1.4, borderColor: colors.veg },
  vegBoxOn: { backgroundColor: colors.veg },
  vegLabel: { fontSize: 12, fontFamily: fonts.bodyExtraBold, color: colors.ink },
  greetWrap: { marginTop: 16 },
  greetSmall: { fontSize: 12.5, color: colors.mutedLight },
  greetBig: { marginTop: 2, fontFamily: fonts.heading, fontSize: 24, color: colors.ink, letterSpacing: -0.8 },
  // Room at the end so the last cards scroll clear of the order bar and cart pill.
  scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 150 },
  noAddrCard: { marginBottom: 16, padding: 16, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primaryMid, backgroundColor: colors.primaryTint },
  noAddrTitle: { fontSize: 14.5, fontFamily: fonts.bodyExtraBold, color: colors.primaryMid },
  noAddrBody: { marginTop: 3, fontSize: 12.5, color: colors.bodyMuted },
  catalogLoader: { marginTop: 24 },
  catalogMessage: { marginTop: 18, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.borderAlt, alignItems: 'center' },
  catalogMessageTitle: { fontSize: 14, fontFamily: fonts.bodyExtraBold, color: colors.ink },
  catalogMessageBody: { marginTop: 3, fontSize: 12.5, color: colors.bodyMuted, textAlign: 'center' },
  chipsScroll: { marginTop: 14, flexGrow: 0 },
  chipItem: { alignItems: 'center', gap: 6, width: 60, marginRight: 14 },
  chipUnavailable: { opacity: 0.45 },
  chipCircle: { width: 56, height: 56, borderRadius: 28 },
  chipLabel: { fontSize: 10.5, lineHeight: 13, fontFamily: fonts.bodyBold, color: colors.ink, textAlign: 'center', maxWidth: 62 },
  viewAllCircle: { backgroundColor: colors.primaryTint, borderWidth: 1.5, borderColor: '#C9AEEC', alignItems: 'center', justifyContent: 'center' },
  sectionHeadRow: { marginTop: 22, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sectionHead: { fontFamily: fonts.heading, fontSize: 18, color: colors.ink, letterSpacing: -0.4 },
  viewAll: { fontSize: 12.5, fontFamily: fonts.bodyBold, color: colors.primaryMid },
  picksList: { marginTop: 12, gap: 12 },
  pickRow: { flexDirection: 'row', borderRadius: 16, borderWidth: 1, borderColor: colors.borderAlt, overflow: 'hidden', backgroundColor: colors.white },
  pickRowDown: { opacity: 0.55 },
  pickDownLabel: { fontSize: 11.5, fontFamily: fonts.bodyExtraBold, color: colors.nonVeg },
  pickImageWrap: { width: 112, backgroundColor: colors.borderAlt },
  pickInfo: { flex: 1, minWidth: 0, padding: 10 },
  pickTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  pickBadge: { height: 20, maxWidth: '80%', paddingHorizontal: 8, borderRadius: 99, backgroundColor: colors.primaryMid, alignItems: 'center', justifyContent: 'center' },
  pickBadgeLabel: { fontSize: 9.5, fontFamily: fonts.bodyExtraBold, color: '#FFF' },
  pickName: { fontSize: 14, fontFamily: fonts.bodyBold, color: colors.ink },
  pickDesc: { marginTop: 2, fontSize: 11, color: colors.mutedLight },
  pickRatingRow: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 3 },
  pickRatingText: { fontFamily: fonts.bodyBold, fontSize: 10, color: colors.mutedLight },
  pickBottomRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pickPrice: { fontSize: 14.5, fontFamily: fonts.bodyExtraBold, color: colors.ink },
  pickAddBtn: { height: 30, paddingHorizontal: 18, borderRadius: 99, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  pickAddLabel: { fontSize: 12, fontFamily: fonts.bodyExtraBold, letterSpacing: 0.6, color: '#FFF' },
});
