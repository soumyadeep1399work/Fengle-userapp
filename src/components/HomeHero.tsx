import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme';
import { HomeBanner } from '../api/banners';
import MediaSlideshow from './MediaSlideshow';

/** How far the page scrolls while the banner shrinks to just the address and search bar. */
export const HERO_COLLAPSE_RANGE = 170;

interface Props {
  banners: HomeBanner[];
  /** The Home list's scroll position: the banner shrinks as it grows. */
  scrollY: Animated.Value;
  /** Status bar height; the banner runs underneath it. */
  topInset: number;
  /** Height of the address + search block laid over the top of the banner. */
  overlayHeight: number;
  /** False while Home is out of view, so videos stop. */
  active: boolean;
  onPressBanner: (banner: HomeBanner) => void;
  /** The address row and search bar, drawn on the banner. */
  children: React.ReactNode;
}

/**
 * The admin's animated banner at the top of Home, behind the address and search bar (like the big promo strip in other food
 * apps). It shrinks to just the address and search as the page scrolls, and Home doesn't render it at all when nothing is live.
 */
export default function HomeHero({ banners, scrollY, topInset, overlayHeight, active, onPressBanner, children }: Props) {
  const { width } = useWindowDimensions();
  // About 4:3 on phones, never taller than 340: the admin panel tells the client to design for this.
  const mediaHeight = Math.round(Math.min(width * 0.78, 340)) + topInset;
  const collapsedHeight = topInset + overlayHeight;
  const range = Math.max(1, Math.min(HERO_COLLAPSE_RANGE, mediaHeight - collapsedHeight));

  const height = scrollY.interpolate({ inputRange: [0, range], outputRange: [mediaHeight, collapsedHeight], extrapolate: 'clamp' });
  const fade = scrollY.interpolate({ inputRange: [0, range * 0.85], outputRange: [1, 0], extrapolate: 'clamp' });

  // Once the banner has shrunk away, its videos stop until it opens up again.
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const id = scrollY.addListener(({ value }) => setShown(value < range * 0.85));
    return () => scrollY.removeListener(id);
  }, [scrollY, range]);

  return (
    <Animated.View style={[styles.hero, { height }]}>
      <Animated.View style={[styles.media, { height: mediaHeight, opacity: fade }]}>
        <MediaSlideshow slides={banners} height={mediaHeight} playing={active && shown} showSound={false} onPressSlide={(slide) => onPressBanner(slide as HomeBanner)} />
      </Animated.View>
      {/* Keeps the white address text readable on light videos. */}
      <LinearGradient
        colors={['rgba(37,28,33,0.55)', 'rgba(37,28,33,0)']}
        style={[styles.scrim, { height: collapsedHeight + 30 }]}
        pointerEvents="none"
      />
      <View style={[styles.overlay, { paddingTop: topInset }]} pointerEvents="box-none">
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', backgroundColor: colors.primary },
  media: { position: 'absolute', top: 0, left: 0, right: 0 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0 },
});
