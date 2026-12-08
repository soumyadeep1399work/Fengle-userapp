import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Item } from '../types';
import { colors, fonts, radii, spacing } from '../theme';
import VegDot from './VegDot';
import PriceTag from './PriceTag';
import { formatFullDate } from '../utils/time';
import { HeartIcon, StarIcon } from './Icons';
import { useFavorites } from '../context/FavoritesContext';
import { imageSource } from '../utils/images';

interface Props {
  item: Item;
  qty: number;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
  /** Tapping the dish (anywhere but the heart and the add buttons) opens its detail sheet. */
  onOpen?: () => void;
}

export default function ItemRow({ item, qty, onAdd, onIncrement, onDecrement, onOpen }: Props) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const favorite = isFavorite(item.id);
  const [photoFailed, setPhotoFailed] = useState(false);
  // Shown in the menu but can't be ordered right now: the whole row fades and says so.
  const down = !item.available;
  return (
    <Pressable
      onPress={onOpen}
      disabled={!onOpen}
      style={[styles.row, down && styles.rowDown]}
      accessibilityRole={onOpen ? 'button' : undefined}
      accessibilityHint={onOpen ? 'Shows the dish details' : undefined}
    >
      <View style={styles.info}>
        <View style={styles.titleLine}>
          <VegDot veg={item.veg} />
          <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
          <Pressable onPress={() => toggleFavorite(item)} hitSlop={10} style={styles.heart}>
            <HeartIcon size={16} filled={favorite} color={favorite ? colors.conflictRed : colors.faint} />
          </Pressable>
        </View>
        {!!item.portion && (
          <View style={styles.portionChip}><Text style={styles.portionText}>{item.portion}</Text></View>
        )}
        <Text style={styles.desc}>{item.desc}</Text>
        {item.avgRating != null && (
          <View style={styles.ratingRow}>
            <StarIcon size={12} filled color={colors.gold} />
            <Text style={styles.ratingText}>{item.avgRating.toFixed(1)} ({item.ratingCount})</Text>
          </View>
        )}
        {down && (
          <Text style={styles.downLabel}>
            {item.unavailableReason === 'out_of_area' ? 'Currently unavailable in your area' : 'Currently unavailable'}
          </Text>
        )}
        <View style={styles.priceRow}>
          <PriceTag price={item.price} offerPrice={item.offerPrice} style={styles.price} />
          {item.offerPrice != null && !!item.offerEndsAt && (
            <Text style={styles.offerEnds}>Offer ends {formatFullDate(item.offerEndsAt)}</Text>
          )}
        </View>
      </View>
      <View style={styles.photoCol}>
        {item.imageUrl && !photoFailed ? (
          <Image source={imageSource(item.imageUrl, 300)} style={styles.photoImage} onError={() => setPhotoFailed(true)} />
        ) : (
          <LinearGradient colors={['#EEE4FA', '#D2BEEF']} style={styles.photo}>
            <View style={styles.photoDot} />
          </LinearGradient>
        )}
        {down ? null : qty === 0 ? (
          <Pressable onPress={onAdd} style={styles.addBtn}>
            <Text style={styles.addLabel}>ADD</Text>
          </Pressable>
        ) : (
          <View style={styles.stepper}>
            <Pressable onPress={onDecrement} hitSlop={8} style={styles.stepBtn}>
              <Text style={styles.stepSymbol}>−</Text>
            </Pressable>
            <Text style={styles.stepQty}>{qty}</Text>
            <Pressable onPress={onIncrement} hitSlop={8} style={styles.stepBtn}>
              <Text style={styles.stepSymbolSmall}>+</Text>
            </Pressable>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  rowDown: { opacity: 0.45 },
  downLabel: { marginTop: 6, fontFamily: fonts.bodyExtraBold, fontSize: 12, color: colors.nonVeg },
  info: { flex: 1, minWidth: 0 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  heart: { marginLeft: 'auto', paddingLeft: 6 },
  name: { fontFamily: fonts.bodyBold, fontSize: 15.5, color: colors.ink, letterSpacing: -0.2, flexShrink: 1 },
  portionChip: { alignSelf: 'flex-start', marginTop: 5, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radii.pill, backgroundColor: colors.primaryTint },
  portionText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.primaryMid },
  desc: { marginTop: 4, fontFamily: fonts.body, fontSize: 12.5, color: colors.bodyMuted, lineHeight: 17 },
  ratingRow: { marginTop: 5, flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.mutedLight },
  priceRow: { marginTop: 8 },
  offerEnds: { marginTop: 2, fontFamily: fonts.bodyBold, fontSize: 11, color: colors.veg },
  price: { fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.ink },
  photoCol: { width: 92, alignItems: 'center' },
  photo: {
    width: 88,
    height: 88,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(37,28,33,0.2)',
    borderStyle: 'dashed',
  },
  photoImage: { width: 88, height: 88, borderRadius: radii.md, backgroundColor: '#EEE4FA' },
  photoDot: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: 'rgba(37,28,33,0.16)',
  },
  addBtn: {
    marginTop: -16,
    height: 34,
    paddingHorizontal: 20,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  addLabel: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.primaryMid, letterSpacing: 0.5 },
  stepper: {
    marginTop: -16,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  stepBtn: { width: 34, alignItems: 'center', justifyContent: 'center' },
  stepSymbol: { fontFamily: fonts.bodyBold, fontSize: 19, color: colors.surfaceCream },
  stepSymbolSmall: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.surfaceCream },
  stepQty: { minWidth: 18, textAlign: 'center', fontFamily: fonts.bodyExtraBold, fontSize: 14, color: colors.surfaceCream },
});
