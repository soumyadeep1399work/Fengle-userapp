import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, fonts, radii } from '../theme';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useOrders } from '../context/OrdersContext';
import { OrderRecord } from '../types';
import { fetchActiveOrders } from '../api/orders';

/** How often Home re-reads the orders while one is running, so the bar's status keeps up. */
const REFRESH_MS = 30000;

export const ACTIVE_ORDER_BAR_HEIGHT = 60;

function isActive(order: OrderRecord): boolean {
  return !order.cancelled && order.statusStep < 4;
}

function statusOf(order: OrderRecord): { title: string; sub: string } {
  const what = order.catName;
  if (order.statusStep >= 3) return { title: 'Your rider is almost there', sub: order.etaLabel ?? what };
  if (order.statusStep === 2) return { title: 'Your rider is on the way', sub: order.etaLabel ?? what };
  if (order.statusStep === 1) {
    if (order.readyAt) return { title: 'Food is ready', sub: `Waiting for pickup · ${what}` };
    if (order.preparingAt) return { title: 'Preparing your food', sub: what };
    return { title: 'Order confirmed', sub: what };
  }
  return { title: 'Order placed', sub: `Waiting for the kitchen · ${what}` };
}

function BikeIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#FFF" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={5.5} cy={17} r={3} />
      <Circle cx={18.5} cy={17} r={3} />
      <Path d="M8.5 17h5l3-6h-4l-2-3H8M13.5 17L11 11M16.5 11l2 6" />
    </Svg>
  );
}

interface Props {
  /** Distance from the bottom of the screen, like FloatingCartBar. */
  bottom: number;
}

/** The "your order is on its way" bar at the bottom of Home, for orders that aren't delivered or cancelled yet. */
export default function ActiveOrderBar({ bottom }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { orders, refreshOrders } = useOrders();
  // From GET /orders/active once read; until then (or on a server without it) the orders already loaded for the app.
  const [fromServer, setFromServer] = useState<OrderRecord[] | null>(null);
  const active = (fromServer ?? orders).filter(isActive);
  const hasActive = active.length > 0;

  const refresh = useCallback(async () => {
    try {
      const running = await fetchActiveOrders();
      if (running) setFromServer(running);
      else await refreshOrders(); // older server: the full list
    } catch {
      // Keep what is shown; the next tick tries again.
    }
  }, [refreshOrders]);

  // Re-read when Home comes back into view, and every 30 s while an order is running and Home is showing.
  useFocusEffect(
    useCallback(() => {
      refresh();
      if (!hasActive) return undefined;
      const timer = setInterval(refresh, REFRESH_MS);
      return () => clearInterval(timer);
    }, [hasActive, refresh]),
  );

  if (!hasActive) return null;
  // Orders come newest first.
  const order = active[0];
  const more = active.length - 1;
  const { title, sub } = statusOf(order);

  return (
    <View style={[styles.wrap, { bottom }]}>
      <Pressable
        onPress={() => navigation.navigate('OrderStatus', { orderId: order.id })}
        style={styles.bar}
        accessibilityRole="button"
        accessibilityLabel={`${title}. Track order`}
      >
        <View style={styles.icon}>
          <BikeIcon />
        </View>
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          <Text style={styles.sub} numberOfLines={1}>{sub}</Text>
        </View>
        <Text style={styles.track}>Track</Text>
      </Pressable>
      {more > 0 && (
        <Pressable onPress={() => navigation.navigate('OrderHistory', undefined, { pop: true })} hitSlop={6} style={styles.more}>
          <Text style={styles.moreText}>+{more} more</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  bar: {
    height: ACTIVE_ORDER_BAR_HEIGHT,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  title: { fontSize: 14, fontFamily: fonts.bodyExtraBold, color: '#FFF' },
  sub: { marginTop: 2, fontSize: 12, fontFamily: fonts.bodyMedium, color: 'rgba(255,255,255,0.82)' },
  track: { fontSize: 13.5, fontFamily: fonts.bodyExtraBold, color: colors.gold },
  more: { position: 'absolute', top: -10, right: 12, backgroundColor: colors.gold, borderRadius: radii.pill, paddingHorizontal: 8, paddingVertical: 2, elevation: 9 },
  moreText: { fontSize: 11, fontFamily: fonts.bodyExtraBold, color: colors.ink },
});
