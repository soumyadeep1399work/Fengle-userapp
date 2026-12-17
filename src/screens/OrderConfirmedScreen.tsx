import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts, radii } from '../theme';
import { COD_PAY_LABEL, displayOrderId, useOrders } from '../context/OrdersContext';
import { formatMoney } from '../utils/money';
import { serverNow } from '../api/client';
import { CheckIcon } from '../components/Icons';
import { cancelMessageFor } from '../utils/cancelMessage';

type Props = NativeStackScreenProps<RootStackParamList, 'OrderConfirmed'>;

// A short chime when the order goes through. A placeholder until the client's own sound arrives: replace this file.
const ORDER_PLACED_SOUND = require('../../assets/sounds/order-placed.wav');

export default function OrderConfirmedScreen({ navigation, route }: Props) {
  const { orderId } = route.params;
  const { getOrder, cancelOrder } = useOrders();
  const order = getOrder(orderId);

  // Chime plus a short buzz the moment the confirmation shows. Best-effort: a sound problem must never get in the way of the screen.
  const chime = useAudioPlayer(ORDER_PLACED_SOUND);
  const chimed = useRef(false);
  useEffect(() => {
    if (chimed.current) return;
    chimed.current = true;
    Vibration.vibrate(150);
    (async () => {
      try {
        await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' });
        chime.seekTo(0);
        chime.play();
      } catch {
        // No sound is better than a broken confirmation.
      }
    })();
  }, [chime]);

  // The deadline is server time, so count down against the server's clock.
  const [now, setNow] = useState(serverNow());
  const canStillCancel = !!order && !order.cancelled && order.cancellableUntil != null && now < order.cancellableUntil;

  useEffect(() => {
    if (!canStillCancel) return;
    const id = setInterval(() => setNow(serverNow()), 1000);
    return () => clearInterval(id);
  }, [canStillCancel]);

  if (!order) return null;

  const secondsLeft = order.cancellableUntil ? Math.max(0, Math.ceil((order.cancellableUntil - now) / 1000)) : 0;

  function handleCancel() {
    Alert.alert('Cancel order', cancelMessageFor(order!), [
      { text: 'Keep order', style: 'cancel' },
      {
        text: 'Cancel order',
        style: 'destructive',
        onPress: () => {
          // Leave only once the cancellation went through (the server can refuse it).
          cancelOrder(orderId).then((ok) => {
            if (ok) navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
          });
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.center}>
        <View style={styles.circle}>
          <CheckIcon size={38} color={colors.surfaceCream} strokeWidth={2.8} />
        </View>
        <Text style={styles.title}>Order placed</Text>
        <Text style={styles.subtitle}>Your {order.catName} order is on the fire. We&apos;ll ping you at every step.</Text>

        <View style={styles.card}>
          <Row label="Order" value={`#${displayOrderId(order.id)}`} />
          <Row label={order.payLabel === COD_PAY_LABEL ? 'To pay' : 'Paid'} value={`${formatMoney(order.total)} · ${order.payLabel}`} />
          {!!order.prep && <Row label="Usually takes" value={order.prep} />}
        </View>

        <Pressable onPress={() => navigation.replace('OrderStatus', { orderId })} style={styles.trackBtn}>
          <Text style={styles.trackLabel}>Track this order</Text>
        </Pressable>
        <Pressable onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Home' }] })}>
          <Text style={styles.homeLabel}>Back to home</Text>
        </Pressable>
        {canStillCancel && (
          <Pressable onPress={handleCancel}>
            <Text style={styles.cancelLabel}>Cancel order ({secondsLeft}s left)</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 30 },
  circle: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 4, fontFamily: fonts.heading, fontSize: 22, color: colors.ink, letterSpacing: -0.5 },
  subtitle: { fontSize: 13.5, lineHeight: 20, color: colors.bodyMuted, textAlign: 'center' },
  card: { marginTop: 8, width: '100%', maxWidth: 260, borderRadius: radii.md, borderWidth: 1, borderColor: colors.borderAlt, padding: 14, gap: 9 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  rowLabel: { fontSize: 13, color: colors.mutedLight },
  rowValue: { fontSize: 13, fontFamily: fonts.bodyBold, color: colors.ink },
  trackBtn: { marginTop: 4, width: '100%', maxWidth: 260, height: 50, borderRadius: radii.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  trackLabel: { fontSize: 14, fontFamily: fonts.bodyExtraBold, color: colors.surfaceCream },
  homeLabel: { fontSize: 13, fontFamily: fonts.bodyBold, color: colors.bodyMuted },
  cancelLabel: { marginTop: 4, fontSize: 12.5, fontFamily: fonts.bodyBold, color: colors.conflictRed },
});
