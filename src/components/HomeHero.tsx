import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme';
import { HomeBanner } from '../api/banners';
import MediaSlideshow from './MediaSlideshow';

/** The banner's full height and how far it slides up before only the address and search bar are left. */
export function heroSizes(screenWidth: number, topInset: number, overlayHeight: number) {
  // About 4:3 on phones, never taller than 340: the admin panel tells the client to design for this.
  const mediaHeight = Math.round(Math.min(screenWidth * 0.78, 340)) + topInset;
  const collapsedHeight = topInset + overlayHeight;
  return { mediaHeight, collapsedHeight, range: Math.max(1, mediaHeight - collapsedHeight) };
}

interface Props {
  banners: HomeBanner[];
  /** The Home list's scroll position (driven natively). */
  scrollY: Animated.Value;
  topInset: number;
  /** Height of the address + search block laid over the top of the banner. */
  overlayHeight: number;
  mediaHeight: number;
  range: number;
  /** False while Home is out of view, so videos stop. */
  active: boolean;
  onPressBanner: (banner: HomeBanner) => void;
  /** The address row and search bar, drawn on the banner. */
  children: React.ReactNode;
}

/**
 * The admin's animated banner at the top of Home, behind the address and search bar. It never changes size: Home slides the
 * whole block up as the page scrolls, and this keeps the address and search pinned to the top of the screen by moving them
 * down by the same amount. Resizing it while scrolling made the list below jump (a flicker when scrolling back up).
 */
export default function HomeHero({ banners, scrollY, topInset, overlayHeight, mediaHeight, range, active, onPressBanner, children }: Props) {
  const pin = scrollY.interpolate({ inputRange: [0, range], outputRange: [0, range], extrapolate: 'clamp' });
  const fade = scrollY.interpolate({ inputRange: [0, range * 0.85], outputRange: [1, 0], extrapolate: 'clamp' });

  // Once the banner has slid away, its videos pause until it comes back (they resume, they don't restart).
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const id = scrollY.addListener(({ value }) => setShown(value < range * 0.85));
    return () => scrollY.removeListener(id);
  }, [scrollY, range]);

  return (
    <View style={[styles.hero, { height: mediaHeight }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <MediaSlideshow
          slides={banners}
          height={mediaHeight}
          playing={active && shown}
          showSound={false}
          onPressSlide={(slide) => onPressBanner(slide as HomeBanner)}
        />
      </Animated.View>
      <Animated.View style={[styles.pinned, { transform: [{ translateY: pin }] }]} pointerEvents="box-none">
        {/* Keeps the white address text readable on light videos. */}
        <LinearGradient
          colors={['rgba(37,28,33,0.55)', 'rgba(37,28,33,0)']}
          style={[styles.scrim, { height: topInset + overlayHeight + 30 }]}
          pointerEvents="none"
        />
        <View style={{ paddingTop: topInset }} pointerEvents="box-none">
          {children}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', backgroundColor: colors.primary },
  pinned: { position: 'absolute', top: 0, left: 0, right: 0 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0 },
});
