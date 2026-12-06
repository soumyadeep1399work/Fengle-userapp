import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, radii } from '../../theme';
import { FoodBag, KitchenStreet, SCOOTER, STREET, Scooter } from './storyArt';

/** Why Fengle, one card at a time. */
const REASONS: [string, string][] = [
  ['Handpicked kitchens', 'Chosen by the Fengle team for food quality and hygiene.'],
  ['Great value', 'Affordable food and offers made for Fengle customers.'],
  ['One craving, one kitchen', 'Your order is cooked together and travels together.'],
  ['Follow it home', 'Watch your delivery partner live once your food is picked up.'],
];

const MINI_LINES = ['Fresh from a partner kitchen', 'Handpicked by Fengle', 'On its way to you'];

function useRotating(count: number, everyMs: number): number {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), everyMs);
    return () => clearInterval(timer);
  }, [count, everyMs]);
  return index;
}

/** A value that runs 0 → 1 over and over. */
function useLoop(ms: number, easing: (t: number) => number = Easing.linear): Animated.Value {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(value, { toValue: 1, duration: ms, easing, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [value, ms, easing]);
  return value;
}

interface Props {
  /** False until someone is on the way to the kitchen: the street then shows the kitchen cooking, with no scooter. */
  riderComing: boolean;
  /** "ETA : 25 MINS", or null. */
  label: string | null;
  /** Height covered by the bottom panel. */
  bottomPadding: number;
}

/** Shown in place of the map until the food is picked up: a short loop about Fengle and the partner kitchen. */
export default function PickupStory({ riderComing, label, bottomPadding }: Props) {
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const reason = useRotating(REASONS.length, 4500);
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 450, useNativeDriver: true }).start();
  }, [reason, fade]);

  // Ride in, wait at the door, fade out, and again.
  const ride = useRef(new Animated.Value(0)).current;
  const gone = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!riderComing) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(ride, { toValue: 1, duration: 3000, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.delay(3200),
        Animated.timing(gone, { toValue: 1, duration: 500, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
      ride.setValue(0);
      gone.setValue(0);
    };
  }, [riderComing, ride, gone]);

  const steam = useLoop(2400);
  const hop = useLoop(900);

  const scale = Math.max(0, Math.min(room.width / STREET.width, room.height / STREET.height));
  const sceneWidth = STREET.width * scale;
  const sceneHeight = STREET.height * scale;
  const fadeOut = gone.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  return (
    <LinearGradient colors={['#EFE6FB', '#F7F2FE', '#FFFFFF']} style={StyleSheet.absoluteFill}>
      <View style={[styles.fill, { paddingBottom: bottomPadding }]}>
        {!!label && (
          <View style={styles.eta}>
            <Text style={styles.etaText}>{label}</Text>
          </View>
        )}
        <Animated.View style={[styles.reason, { opacity: fade }]}>
          <Text style={styles.reasonEyebrow}>Why Fengle</Text>
          <Text style={styles.reasonTitle}>{REASONS[reason][0]}</Text>
          <Text style={styles.reasonBody}>{REASONS[reason][1]}</Text>
        </Animated.View>

        <View
          style={styles.stage}
          onLayout={(e: LayoutChangeEvent) => setRoom({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
        >
          {scale > 0 && (
            <View style={{ width: sceneWidth, height: sceneHeight }}>
              <KitchenStreet width={sceneWidth} height={sceneHeight} />
              {[0, 1, 2].map((i) => (
                <Animated.View
                  key={i}
                  style={[
                    styles.puff,
                    {
                      left: (316 + (i % 2) * 8) * scale,
                      top: (28 - i * 9) * scale,
                      width: (10 + i * 3) * scale,
                      height: (10 + i * 3) * scale,
                      borderRadius: 12 * scale,
                      opacity: steam.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.9, 0] }),
                      transform: [{ translateY: steam.interpolate({ inputRange: [0, 1], outputRange: [8 * scale, -12 * scale] }) }],
                    },
                  ]}
                />
              ))}
              {riderComing && (
                <>
                  <Animated.View
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: (196 - SCOOTER.height) * scale,
                      opacity: fadeOut,
                      transform: [{ translateX: ride.interpolate({ inputRange: [0, 1], outputRange: [-SCOOTER.width * scale, 96 * scale] }) }],
                    }}
                  >
                    <Scooter width={SCOOTER.width * scale} height={SCOOTER.height * scale} />
                  </Animated.View>
                  <Animated.View
                    style={{
                      position: 'absolute',
                      left: 213 * scale,
                      top: 146 * scale,
                      opacity: Animated.multiply(fadeOut, ride.interpolate({ inputRange: [0, 0.92, 1], outputRange: [0, 0, 1] })),
                      transform: [{ translateY: hop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -7 * scale, 0] }) }],
                    }}
                  >
                    <FoodBag width={28 * scale} height={32 * scale} />
                  </Animated.View>
                </>
              )}
            </View>
          )}
        </View>
      </View>
    </LinearGradient>
  );
}

/** The small corner version, while the live map is on screen. */
export function PickupStoryMini({ onClose }: { onClose: () => void }) {
  const line = useRotating(MINI_LINES.length, 3500);
  const bob = useLoop(700);
  const road = useLoop(900);
  const width = 72;
  return (
    <View style={styles.mini}>
      <View style={styles.miniStage}>
        <Animated.View style={{ transform: [{ translateY: bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -2, 0] }) }] }}>
          <Scooter width={width} height={(width * SCOOTER.height) / SCOOTER.width} />
        </Animated.View>
        <View style={styles.miniRoad}>
          <Animated.View style={[styles.miniDashes, { transform: [{ translateX: road.interpolate({ inputRange: [0, 1], outputRange: [0, -24] }) }] }]}>
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <View key={i} style={styles.miniDash} />
            ))}
          </Animated.View>
        </View>
      </View>
      <Text style={styles.miniText} numberOfLines={2}>{MINI_LINES[line]}</Text>
      <Pressable onPress={onClose} hitSlop={12} style={styles.miniClose} accessibilityLabel="Hide animation">
        <Text style={styles.miniCloseText}>×</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center' },
  eta: { marginTop: 14, paddingHorizontal: 12, height: 30, borderRadius: 4, backgroundColor: colors.ink, justifyContent: 'center' },
  etaText: { fontSize: 13, fontFamily: fonts.bodyExtraBold, color: '#FFF' },
  reason: {
    alignSelf: 'stretch', marginHorizontal: 20, marginTop: 12, minHeight: 92, paddingVertical: 10, paddingHorizontal: 16, borderRadius: radii.md,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCCBF5', alignItems: 'center', justifyContent: 'center',
  },
  reasonEyebrow: { fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', fontFamily: fonts.bodyBold, color: colors.gold },
  reasonTitle: { marginTop: 2, fontFamily: fonts.heading, fontSize: 18, color: colors.primary, textAlign: 'center' },
  reasonBody: { marginTop: 2, fontSize: 12.5, lineHeight: 17, fontFamily: fonts.bodyMedium, color: colors.bodyMuted, textAlign: 'center' },
  stage: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  puff: { position: 'absolute', backgroundColor: '#CBB8EA' },
  mini: {
    position: 'absolute', left: 12, top: 12, width: 122, padding: 8, borderRadius: radii.md, backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: '#DCCBF5', elevation: 5, alignItems: 'center',
  },
  miniStage: { alignItems: 'center', alignSelf: 'stretch', overflow: 'hidden' },
  miniRoad: { alignSelf: 'stretch', height: 6, borderRadius: 3, backgroundColor: '#BCA6E0', overflow: 'hidden', justifyContent: 'center' },
  miniDashes: { flexDirection: 'row', width: 168 },
  miniDash: { width: 12, marginRight: 12, height: 2, backgroundColor: '#FFFFFF' },
  miniText: { marginTop: 5, minHeight: 28, fontSize: 10.5, lineHeight: 14, fontFamily: fonts.bodyBold, color: colors.primary, textAlign: 'center' },
  miniClose: { position: 'absolute', right: 6, top: 2 },
  miniCloseText: { fontSize: 16, color: colors.mutedLight },
});
