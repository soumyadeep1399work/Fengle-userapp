import React, { useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radii } from '../theme';
import { Item } from '../types';
import { fetchItemMedia, MediaSlide } from '../api/media';
import { formatFullDate } from '../utils/time';
import { formatMoney } from '../utils/money';
import VegDot from './VegDot';
import PriceTag from './PriceTag';
import MediaSlideshow from './MediaSlideshow';
import { StarIcon } from './Icons';

interface Props {
  /** The dish to show; null keeps the sheet closed. */
  item: Item | null;
  qty: number;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
  onClose: () => void;
}

/** The dish's own photo, used when the admin hasn't set a slideshow (or it can't be loaded). */
function fallbackSlides(item: Item): MediaSlide[] {
  return item.imageUrl ? [{ id: `photo-${item.id}`, kind: 'photo', url: item.imageUrl, posterUrl: null }] : [];
}

/**
 * Opens when a dish is tapped: its slideshow on top (videos and photos from the admin panel), then the description and the
 * add button. Not React Native's Modal, for the same stacking reason as BottomSheet.
 */
export default function ItemDetailSheet({ item, qty, onAdd, onIncrement, onDecrement, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [slides, setSlides] = useState<MediaSlide[] | null>(null);
  const itemId = item?.id;

  useEffect(() => {
    if (!item) return;
    let live = true;
    setSlides(null);
    fetchItemMedia(item.id).then((media) => live && setSlides(media.length ? media : fallbackSlides(item)));
    return () => {
      live = false;
    };
  }, [itemId]);

  // Android back closes the sheet rather than leaving the screen.
  useEffect(() => {
    if (!item) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [itemId, onClose]);

  if (!item) return null;
  const down = !item.available;
  const mediaHeight = Math.round(Math.min(width * 0.78, height * 0.42));
  // No slideshow and no photo: the sheet starts with the dish name instead of an empty picture area.
  const noMedia = slides !== null && slides.length === 0;

  return (
    <View style={styles.overlay}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { maxHeight: height * 0.9, paddingBottom: 16 + insets.bottom }]}>
        {noMedia ? (
          <Pressable onPress={onClose} hitSlop={10} style={[styles.close, styles.closeOnSheet]} accessibilityLabel="Close">
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        ) : (
        <View style={[styles.media, { height: mediaHeight }]}>
          {slides ? (
            <MediaSlideshow slides={slides} height={mediaHeight} playing />
          ) : (
            <View style={[styles.mediaLoading, { height: mediaHeight }]} />
          )}
          <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityLabel="Close">
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>
        )}

        <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 8 }} bounces={false}>
          <View style={[styles.titleLine, noMedia && { paddingRight: 40 }]}>
            <VegDot veg={item.veg} />
            <Text style={styles.name}>{item.name}</Text>
          </View>
          <View style={styles.metaRow}>
            {!!item.portion && (
              <View style={styles.portionChip}><Text style={styles.portionText}>{item.portion}</Text></View>
            )}
            {item.avgRating != null && (
              <View style={styles.rating}>
                <StarIcon size={12} filled color={colors.gold} />
                <Text style={styles.ratingText}>{item.avgRating.toFixed(1)} ({item.ratingCount})</Text>
              </View>
            )}
          </View>
          {!!item.desc && <Text style={styles.desc}>{item.desc}</Text>}
          {item.offerPrice != null && !!item.offerEndsAt && (
            <Text style={styles.offerEnds}>Offer ends {formatFullDate(item.offerEndsAt)}</Text>
          )}
          {down && (
            <Text style={styles.downLabel}>
              {item.unavailableReason === 'out_of_area' ? 'Currently unavailable in your area' : 'Currently unavailable'}
            </Text>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <PriceTag price={item.price} offerPrice={item.offerPrice} style={styles.price} />
          {down ? null : qty === 0 ? (
            <Pressable onPress={onAdd} style={styles.addBtn} accessibilityRole="button">
              <Text style={styles.addLabel}>Add to cart</Text>
            </Pressable>
          ) : (
            <View style={styles.stepper}>
              <Pressable onPress={onDecrement} hitSlop={8} style={styles.stepBtn} accessibilityLabel="Remove one">
                <Text style={styles.stepSymbol}>−</Text>
              </Pressable>
              <Text style={styles.stepQty}>{qty}</Text>
              <Pressable onPress={onIncrement} hitSlop={8} style={styles.stepBtn} accessibilityLabel="Add one more">
                <Text style={styles.stepSymbol}>+</Text>
              </Pressable>
            </View>
          )}
        </View>
        {qty > 0 && <Text style={styles.inCart}>{qty} in your cart · {formatMoney(qty * item.effectivePrice)}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 1000, elevation: 24, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(37,28,33,0.74)' },
  sheet: { backgroundColor: colors.sheetBg, borderTopLeftRadius: radii.xxl, borderTopRightRadius: radii.xxl, overflow: 'hidden' },
  media: { backgroundColor: colors.ink },
  mediaLoading: { backgroundColor: '#E5DAF3' },
  close: {
    position: 'absolute', top: 10, left: 10, width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(37,28,33,0.6)', alignItems: 'center', justifyContent: 'center',
  },
  closeOnSheet: { left: undefined, right: 14, top: 14, zIndex: 2, backgroundColor: colors.border },
  closeText: { color: '#FFF', fontSize: 14, fontFamily: fonts.bodyBold },
  body: { paddingHorizontal: 20, paddingTop: 16, flexGrow: 0 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontFamily: fonts.heading, fontSize: 20, color: colors.ink, letterSpacing: -0.4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  portionChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radii.pill, backgroundColor: colors.primaryTint },
  portionText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.primaryMid },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { fontFamily: fonts.bodyBold, fontSize: 11.5, color: colors.mutedLight },
  desc: { marginTop: 10, fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.body },
  offerEnds: { marginTop: 8, fontFamily: fonts.bodyBold, fontSize: 12, color: colors.goldChipText },
  downLabel: { marginTop: 10, fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.nonVeg },
  footer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    paddingHorizontal: 20, paddingTop: 14, marginTop: 6, borderTopWidth: 1, borderTopColor: colors.borderAlt,
  },
  price: { fontSize: 18 },
  addBtn: { height: 46, paddingHorizontal: 26, borderRadius: radii.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  addLabel: { fontFamily: fonts.bodyExtraBold, fontSize: 14.5, color: '#FFF' },
  stepper: { height: 46, flexDirection: 'row', alignItems: 'center', borderRadius: radii.md, backgroundColor: colors.primary, paddingHorizontal: 6 },
  stepBtn: { width: 40, height: 46, alignItems: 'center', justifyContent: 'center' },
  stepSymbol: { fontFamily: fonts.bodyBold, fontSize: 20, color: '#FFF' },
  stepQty: { minWidth: 22, textAlign: 'center', fontFamily: fonts.bodyExtraBold, fontSize: 15, color: '#FFF' },
  inCart: { marginTop: 8, paddingHorizontal: 20, fontSize: 12, fontFamily: fonts.bodyMedium, color: colors.mutedLight },
});
