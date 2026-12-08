import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, LayoutChangeEvent, Linking, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, fonts, radii } from '../../theme';
import { OrderRecord } from '../../types';
import { OrderTracking } from '../../api/tracking';
import { displayOrderId } from '../../context/OrdersContext';
import { formatMoney } from '../../utils/money';
import { decodePolyline } from '../../utils/routeGeometry';
import { ForkIcon, PhoneIcon } from '../Icons';
import TrackingMap from './TrackingMap';
import PickupStory, { PickupStoryMini } from './PickupStory';
import MakingVideo from './MakingVideo';
import { fetchMakingVideo, MakingVideo as MakingVideoSource } from '../../api/media';

/** A rider position older than this is called out to the customer. */
const STALE_AFTER_S = 45;
/** Strip of map left showing when the panel is pulled up. */
const MAP_PEEK = 56;

function distanceText(km: number): string {
  return km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m` : `${km.toFixed(1)} km`;
}

function headline(t: OrderTracking, order: OrderRecord): { title: string; body: string } {
  // What the kitchen has said so far.
  const kitchen = order.readyAt ? 'Ready for pickup' : order.preparingAt ? 'Preparing your food' : 'Order confirmed';
  const name = t.rider?.name || 'Your delivery partner';
  // Distances are only spoken of after pickup: before that they would point at the kitchen.
  const away = t.distanceKm != null ? ` ${distanceText(t.distanceKm)} away.` : '';
  switch (t.phase) {
    case 'placed':
      return { title: 'Order placed', body: 'Waiting for the kitchen to accept your order.' };
    case 'finding_rider':
      return { title: kitchen, body: 'Finding a delivery partner for you.' };
    case 'to_pickup':
      return { title: kitchen, body: `${name} is on the way to pick up your order.` };
    case 'at_pickup':
      return { title: kitchen, body: `${name} is at the pickup point to collect your order.` };
    case 'arrived':
      return { title: 'Your delivery partner is here', body: `${name} has reached your location.` };
    default:
      return t.distanceKm != null && t.distanceKm <= 0.5
        ? { title: 'Reaching your location', body: `${name} is almost there.${away}` }
        : { title: 'Order picked up', body: `${name} has picked up your order.${away}` };
  }
}

function pinLabel(t: OrderTracking): string | null {
  if (t.phase === 'arrived') return 'ARRIVED';
  if (t.etaMinutes != null) {
    const mins = Math.max(1, Math.round(t.etaMinutes));
    return `ETA : ${mins} ${mins === 1 ? 'MIN' : 'MINS'}`;
  }
  const afterPickup = t.phase === 'to_customer';
  return afterPickup && t.distanceKm != null ? `${distanceText(t.distanceKm).toUpperCase()} AWAY` : null;
}

/** "Location last updated ..." once the rider's phone has been quiet for a while, else null. */
function useStaleNote(t: OrderTracking, receivedAt: number, active: boolean): string | null {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);
  if (!active || !t.rider) return null;
  if (!t.rider.location) return 'Waiting for your delivery partner’s location.';
  const age = t.rider.location.ageSeconds + Math.max(0, now - receivedAt) / 1000;
  if (age < STALE_AFTER_S) return null;
  const ago = age < 90 ? 'a minute ago' : `${Math.round(age / 60)} minutes ago`;
  return `Location last updated ${ago}.`;
}

function CloseIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.bodyMuted} strokeWidth={2.2} strokeLinecap="round">
      <Path d="M6 6l12 12M18 6L6 18" />
    </Svg>
  );
}

function DotsIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill={colors.bodyMuted}>
      <Circle cx={12} cy={5} r={2} />
      <Circle cx={12} cy={12} r={2} />
      <Circle cx={12} cy={19} r={2} />
    </Svg>
  );
}

function BagIcon() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={colors.bodyMuted} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round">
      <Path d="M5 8h14l-1 13H6L5 8z" />
      <Path d="M9 10V7a3 3 0 016 0v3" />
    </Svg>
  );
}

function PersonIcon() {
  return (
    <Svg width={30} height={30} viewBox="0 0 24 24" fill={colors.mutedLight}>
      <Circle cx={12} cy={8} r={4.2} />
      <Path d="M3.5 21c.6-4.6 4.2-7 8.5-7s7.9 2.4 8.5 7z" />
    </Svg>
  );
}

interface Props {
  order: OrderRecord;
  tracking: OrderTracking;
  receivedAt: number;
  /** Seconds left to cancel, or null when cancelling is no longer possible. */
  cancelSecondsLeft: number | null;
  onCancel: () => void;
  onClose: () => void;
  onHelp: () => void;
  /** Shown when the panel is pulled up: cash reminder, steps, items. */
  children: React.ReactNode;
}

export default function LiveTrackingView({ order, tracking, receivedAt, cancelSecondsLeft, onCancel, onClose, onHelp, children }: Props) {
  const [areaHeight, setAreaHeight] = useState(0);
  const [peekHeight, setPeekHeight] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const sheetHeight = Math.max(peekHeight, areaHeight - MAP_PEEK);
  const travel = Math.max(0, sheetHeight - peekHeight);
  const shift = useRef(new Animated.Value(0)).current;
  const dragFrom = useRef(0);
  const live = useRef({ travel, expanded });
  live.current = { travel, expanded };

  const settle = useCallback(
    (open: boolean) => {
      setExpanded(open);
      Animated.spring(shift, { toValue: open ? 0 : live.current.travel, useNativeDriver: true, bounciness: 0, speed: 16 }).start();
    },
    [shift]
  );

  // Keep the panel in place when its sizes are first measured or its top part grows or shrinks.
  useEffect(() => {
    shift.setValue(live.current.expanded ? 0 : travel);
  }, [travel, shift]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderGrant: () => {
          dragFrom.current = live.current.expanded ? 0 : live.current.travel;
        },
        onPanResponderMove: (_, g) => shift.setValue(Math.max(0, Math.min(live.current.travel, dragFrom.current + g.dy))),
        onPanResponderRelease: (_, g) => {
          const at = dragFrom.current + g.dy;
          settle(g.vy < -0.3 || (g.vy <= 0.3 && at < live.current.travel / 2));
        },
        onPanResponderTerminate: () => settle(live.current.expanded),
      }),
    [shift, settle]
  );

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!live.current.expanded) return false;
        settle(false);
        return true;
      });
      return () => sub.remove();
    }, [settle])
  );

  const route = useMemo(() => (tracking.routePolyline ? decodePolyline(tracking.routePolyline) : []), [tracking.routePolyline]);
  const { title, body } = headline(tracking, order);
  const afterPickup = tracking.phase === 'to_customer' || tracking.phase === 'arrived';
  const staleNote = useStaleNote(tracking, receivedAt, afterPickup);
  const [miniHidden, setMiniHidden] = useState(false);
  // While the kitchen cooks: the admin's making-of video. Once the food is ready (and if no video is set), the drawn story plays
  // until pickup, then the map.
  const [making, setMaking] = useState<MakingVideoSource | null>(null);
  const cooking = !afterPickup && !order.readyAt;
  useEffect(() => {
    if (!cooking) return;
    let live = true;
    fetchMakingVideo().then((v) => live && setMaking(v));
    return () => {
      live = false;
    };
  }, [cooking]);
  const rider = tracking.rider;
  const itemCount = order.lines.reduce((n, l) => n + l.qty, 0);
  const subline = [order.placedTime, `${itemCount ? `${itemCount} ${itemCount === 1 ? 'item' : 'items'}, ` : ''}${formatMoney(order.total)}`]
    .filter(Boolean)
    .join(' | ');

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><CloseIcon /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>ORDER #{displayOrderId(order.id)}</Text>
          <Text style={styles.headerSub} numberOfLines={1}>{subline}</Text>
        </View>
        <Pressable onPress={onHelp} hitSlop={10}><Text style={styles.help}>HELP</Text></Pressable>
        <Pressable onPress={() => setMenuOpen((v) => !v)} hitSlop={10} accessibilityLabel="More options"><DotsIcon /></Pressable>
      </View>

      <View style={styles.area} onLayout={(e: LayoutChangeEvent) => setAreaHeight(e.nativeEvent.layout.height)}>
        {afterPickup ? (
          <>
            <TrackingMap
              destination={tracking.destination}
              rider={rider?.location ?? null}
              route={route}
              label={pinLabel(tracking)}
              bottomPadding={peekHeight}
            />
            {!miniHidden && <PickupStoryMini onClose={() => setMiniHidden(true)} />}
          </>
        ) : cooking && making ? (
          <MakingVideo video={making} label={pinLabel(tracking)} bottomPadding={peekHeight} />
        ) : (
          <PickupStory
            riderComing={tracking.phase === 'to_pickup' || tracking.phase === 'at_pickup'}
            label={pinLabel(tracking)}
            bottomPadding={peekHeight}
          />
        )}

        <Animated.View
          style={[styles.sheet, { height: sheetHeight || undefined, transform: [{ translateY: shift }] }, !areaHeight && { opacity: 0 }]}
        >
          <View {...pan.panHandlers} onLayout={(e: LayoutChangeEvent) => setPeekHeight(Math.ceil(e.nativeEvent.layout.height))} style={styles.peek}>
            <Pressable onPress={() => settle(!expanded)} style={styles.handleHit} accessibilityLabel={expanded ? 'Hide order details' : 'Show order details'}>
              <View style={styles.handle} />
            </Pressable>

            <View style={styles.statusRow}>
              <View style={styles.statusIconCol}>
                {afterPickup ? <BagIcon /> : <ForkIcon size={22} color={colors.bodyMuted} />}
                <Text style={styles.nowBadge}>NOW</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.body}>{body}</Text>
              </View>
              {rider && (
                <View style={styles.avatar}>
                  <PersonIcon />
                  {!!rider.phone && (
                    <Pressable
                      onPress={() => Linking.openURL(`tel:${rider.phone}`).catch(() => {})}
                      style={styles.callBtn}
                      hitSlop={10}
                      accessibilityLabel="Call your delivery partner"
                    >
                      <PhoneIcon size={16} />
                    </Pressable>
                  )}
                </View>
              )}
            </View>

            {tracking.delayed && (
              <View style={styles.alertRow}>
                <View style={styles.alertDot} />
                <Text style={styles.alertText}>Expecting a slight delay in your order.</Text>
              </View>
            )}
            {!!staleNote && <Text style={styles.stale}>{staleNote}</Text>}

            {afterPickup && !!order.deliveryOtp && (
              <View style={styles.otpRow}>
                <Text style={styles.otpLabel}>Delivery code</Text>
                <Text style={styles.otpValue}>{order.deliveryOtp}</Text>
              </View>
            )}

            {cancelSecondsLeft != null && (
              <Pressable onPress={onCancel} style={styles.cancelRow}>
                <Text style={styles.cancelNote}>Free to cancel for {cancelSecondsLeft}s more</Text>
                <Text style={styles.cancelAction}>Cancel order</Text>
              </Pressable>
            )}
          </View>

          <ScrollView style={styles.details} contentContainerStyle={styles.detailsContent} scrollEnabled={expanded}>
            {children}
          </ScrollView>
        </Animated.View>
      </View>

      {menuOpen && (
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)}>
          <SafeAreaView edges={['top']}>
            <View style={styles.menu}>
              <Pressable onPress={() => { setMenuOpen(false); settle(true); }} style={styles.menuItem}>
                <Text style={styles.menuLabel}>Order details</Text>
              </Pressable>
              {cancelSecondsLeft != null && (
                <Pressable onPress={() => { setMenuOpen(false); onCancel(); }} style={styles.menuItem}>
                  <Text style={[styles.menuLabel, { color: colors.conflictRed }]}>Cancel order</Text>
                </Pressable>
              )}
            </View>
          </SafeAreaView>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.borderAlt },
  headerTitle: { fontFamily: fonts.heading, fontSize: 17, color: colors.ink },
  headerSub: { marginTop: 1, fontSize: 12, color: colors.mutedLight },
  help: { fontSize: 14, fontFamily: fonts.bodyExtraBold, color: colors.primary },
  area: { flex: 1, overflow: 'hidden' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface,
    borderTopLeftRadius: 18, borderTopRightRadius: 18, elevation: 12,
  },
  peek: { paddingHorizontal: 18, paddingBottom: 16 },
  handleHit: { alignItems: 'center', paddingTop: 10, paddingBottom: 14 },
  handle: { width: 42, height: 4, borderRadius: 2, backgroundColor: colors.border },
  statusRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  statusIconCol: { alignItems: 'center', gap: 4, paddingTop: 2 },
  nowBadge: { fontSize: 10, fontFamily: fonts.bodyExtraBold, color: '#FFF', backgroundColor: colors.primary, borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1, overflow: 'hidden' },
  title: { fontFamily: fonts.heading, fontSize: 19, color: colors.ink, letterSpacing: -0.4 },
  body: { marginTop: 4, fontSize: 13, lineHeight: 19, color: colors.bodyMuted },
  avatar: { width: 54, height: 54, borderRadius: 8, backgroundColor: colors.greyChipBg, alignItems: 'center', justifyContent: 'center', marginRight: 8, marginBottom: 8 },
  callBtn: { position: 'absolute', right: -9, bottom: -9, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  alertRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 14 },
  alertDot: { width: 9, height: 9, borderRadius: 5, marginTop: 5, backgroundColor: colors.nonVeg },
  alertText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.ink },
  stale: { marginTop: 10, fontSize: 12, color: colors.mutedLight },
  otpRow: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radii.md, backgroundColor: colors.primaryTint, paddingHorizontal: 14, paddingVertical: 10 },
  otpLabel: { fontSize: 12.5, fontFamily: fonts.bodyBold, color: colors.primaryMid },
  otpValue: { fontFamily: fonts.heading, fontSize: 22, letterSpacing: 6, color: colors.ink },
  cancelRow: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: radii.md, borderWidth: 1.5, borderColor: colors.conflictRed, backgroundColor: '#FBEDEB', padding: 12 },
  cancelNote: { flex: 1, fontSize: 12.5, color: colors.ink },
  cancelAction: { fontSize: 12.5, fontFamily: fonts.bodyExtraBold, color: colors.conflictRed },
  details: { flex: 1, borderTopWidth: 1, borderTopColor: colors.borderAlt },
  detailsContent: { padding: 20 },
  menu: { alignSelf: 'flex-end', marginTop: 48, marginRight: 12, minWidth: 180, borderRadius: radii.md, backgroundColor: colors.surface, elevation: 8, paddingVertical: 4 },
  menuItem: { paddingHorizontal: 16, paddingVertical: 12 },
  menuLabel: { fontSize: 14, fontFamily: fonts.bodyBold, color: colors.ink },
});
