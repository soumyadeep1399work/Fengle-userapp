import React, { useCallback, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts } from '../theme';
import { useProfile } from '../context/ProfileContext';
import { BackChevronIcon } from '../components/Icons';

type Props = NativeStackScreenProps<RootStackParamList, 'NotificationSettings'>;

export default function NotificationSettingsScreen({ navigation }: Props) {
  const { profile, updateNotificationPrefs } = useProfile();
  const prefs = profile?.notificationPrefs;

  // Switches here only choose WHICH messages we send; if the phone itself blocks Fengle notifications,
  // nothing arrives, so say so and offer the phone's settings.
  const [phoneBlocked, setPhoneBlocked] = useState(false);
  const checkPermission = useCallback(() => {
    Notifications.getPermissionsAsync()
      .then((p) => setPhoneBlocked(p.status === 'denied'))
      .catch(() => {});
  }, []);
  React.useEffect(() => {
    checkPermission();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && checkPermission());
    return () => sub.remove();
  }, [checkPermission]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8}><BackChevronIcon size={19} /></Pressable>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <View style={styles.body}>
        {phoneBlocked && (
          <Pressable onPress={() => Linking.openSettings().catch(() => {})} style={styles.blocked}>
            <Text style={styles.blockedTitle}>Notifications are off on your phone</Text>
            <Text style={styles.blockedBody}>You won’t get any Fengle alerts until you allow them. Tap to open phone settings.</Text>
          </Pressable>
        )}
        <Row
          label="Order updates"
          sub="Important updates: accepted, picked up, on the way and delivered"
          value={prefs?.orderUpdates ?? true}
          disabled={!prefs}
          onChange={(v) => updateNotificationPrefs({ orderUpdates: v })}
        />
        <Row
          label="Promotions & offers"
          sub="Promotions, new offers and coupons from Fengle"
          value={prefs?.promotions ?? true}
          disabled={!prefs}
          onChange={(v) => updateNotificationPrefs({ promotions: v })}
        />
        <Text style={styles.note}>Your choices are saved to your account. Turning off order updates means you won’t be alerted when your food is picked up or arrives.</Text>
      </View>
    </SafeAreaView>
  );
}

function Row(props: { label: string; sub: string; value: boolean; disabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{props.label}</Text>
        <Text style={styles.rowSub}>{props.sub}</Text>
      </View>
      <Switch
        value={props.value}
        disabled={props.disabled}
        onValueChange={props.onChange}
        trackColor={{ false: colors.border, true: colors.primaryMid }}
        thumbColor={colors.white}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.borderAlt },
  headerTitle: { fontFamily: fonts.heading, fontSize: 19, color: colors.ink },
  body: { padding: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  rowLabel: { fontSize: 14, fontFamily: fonts.bodyBold, color: colors.ink },
  rowSub: { marginTop: 2, fontSize: 11.5, color: colors.mutedLight },
  blocked: { marginBottom: 10, padding: 14, borderRadius: 14, backgroundColor: colors.primaryTint, borderWidth: 1, borderColor: colors.primaryMid },
  blockedTitle: { fontSize: 13.5, fontFamily: fonts.bodyExtraBold, color: colors.primaryMid },
  blockedBody: { marginTop: 3, fontSize: 12, lineHeight: 17, color: colors.bodyMuted },
  note: { marginTop: 16, fontSize: 11.5, lineHeight: 17, color: colors.mutedLight },
});
