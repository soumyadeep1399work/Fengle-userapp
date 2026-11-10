import React, { useCallback } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts } from '../theme';
import { useAddresses } from '../context/AddressContext';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { initialsOf, useProfile } from '../context/ProfileContext';
import { formatMoney } from '../utils/money';
import BottomNavBar from '../components/BottomNavBar';
import {
  ChevronRightIcon, FileTextIcon, HeadsetIcon, HeartLineIcon, LogoutIcon, MapPinIcon, SettingsIcon, ShieldLockIcon, UserIcon, WalletIcon,
} from '../components/AccountIcons';
import { usePullRefresh } from '../utils/usePullRefresh';

type Props = NativeStackScreenProps<RootStackParamList, 'Account'>;

const ACCOUNT_DELETION_URL = 'https://fengle.in/data-deletion.html';
const PRIVACY_POLICY_URL = 'https://www.fengle.in/privacy-policy.html';
const VIOLET = colors.primaryMid;
const LOGOUT_RED = '#D0342C';

export default function AccountScreen({ navigation }: Props) {
  const { refreshAddresses } = useAddresses();
  const { logout, user } = useAuth();
  const { profile, refreshProfile } = useProfile();
  const { favorites, refreshFavorites } = useFavorites();

  // Credits change when orders are paid or refunded, so re-read the profile when this tab opens.
  useFocusEffect(
    useCallback(() => {
      refreshProfile();
    }, [refreshProfile])
  );

  const refresh = usePullRefresh(() => Promise.all([refreshProfile(), refreshAddresses(), refreshFavorites()]));

  const name = profile?.name ?? user?.name ?? null;
  const phone = profile?.phone ?? user?.phone ?? '';
  const phoneLabel = phone.length === 10 ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` : phone;

  const rows: { Icon: (p: { color: string }) => React.JSX.Element; label: string; sub?: string; onPress: () => void }[] = [
    { Icon: UserIcon, label: 'Profile', sub: 'Update your personal information', onPress: () => navigation.navigate('EditProfile') },
    { Icon: MapPinIcon, label: 'Saved Addresses', sub: 'Add, edit or delete delivery addresses', onPress: () => navigation.navigate('Addresses') },
    {
      Icon: WalletIcon,
      label: 'Credits',
      sub: profile ? `Available: ${formatMoney(profile.walletBalance)}` : 'Balance and history',
      onPress: () => navigation.navigate('Wallet'),
    },
    {
      Icon: HeartLineIcon,
      label: 'Favourites',
      sub: favorites.length ? `${favorites.length} dish${favorites.length === 1 ? '' : 'es'} you’ve hearted` : 'Dishes you’ve hearted',
      onPress: () => navigation.navigate('Favorites'),
    },
    { Icon: SettingsIcon, label: 'Settings', sub: 'Notifications, app preferences', onPress: () => navigation.navigate('NotificationSettings') },
    { Icon: HeadsetIcon, label: 'Support', sub: 'Help, complaints and enquiries', onPress: () => navigation.navigate('Support') },
    { Icon: FileTextIcon, label: 'Terms & Conditions', onPress: () => navigation.navigate('TermsView') },
    { Icon: ShieldLockIcon, label: 'Privacy Policy', onPress: () => Linking.openURL(PRIVACY_POLICY_URL).catch(() => {}) },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.title}>Account</Text>
      <ScrollView contentContainerStyle={styles.scroll} style={{ flex: 1 }} refreshControl={refresh}>
        <Pressable onPress={() => navigation.navigate('EditProfile')} style={styles.profileCard}>
          <View style={styles.avatar}>
            {name ? <Text style={styles.avatarLabel}>{initialsOf(name)}</Text> : <UserIcon color="#FFFFFF" size={28} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{name ?? 'Add your name'}</Text>
            {!!phoneLabel && <Text style={styles.phone}>{phoneLabel}</Text>}
          </View>
          <ChevronRightIcon color={colors.ink} size={22} />
        </Pressable>

        {rows.map((r) => (
          <Pressable key={r.label} onPress={r.onPress} style={styles.row}>
            <View style={styles.rowIcon}><r.Icon color={VIOLET} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>{r.label}</Text>
              {!!r.sub && <Text style={styles.rowSub} numberOfLines={1}>{r.sub}</Text>}
            </View>
            <ChevronRightIcon color={colors.ink} size={20} />
          </Pressable>
        ))}

        <Pressable
          onPress={() => {
            logout();
            navigation.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
          }}
          style={styles.row}
        >
          <View style={styles.rowIcon}><LogoutIcon color={LOGOUT_RED} /></View>
          <Text style={[styles.rowLabel, { color: LOGOUT_RED, flex: 1 }]}>Logout</Text>
        </Pressable>

        {/* Google Play requires a way to request account deletion from inside the app. */}
        <Pressable onPress={() => Linking.openURL(ACCOUNT_DELETION_URL).catch(() => {})} style={styles.deleteBtn}>
          <Text style={styles.deleteLabel}>Delete my account</Text>
        </Pressable>
        <Text style={styles.version}>Fengle · v{Constants.expoConfig?.version ?? '1.0.0'}</Text>
      </ScrollView>
      <BottomNavBar active="profile" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  title: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8, fontFamily: fonts.heading, fontSize: 24, color: colors.ink, letterSpacing: -0.5 },
  scroll: { paddingBottom: 24 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 16, marginTop: 6, marginBottom: 6, padding: 14, borderRadius: 18, backgroundColor: '#F3ECFD' },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: VIOLET, alignItems: 'center', justifyContent: 'center' },
  avatarLabel: { fontSize: 19, fontFamily: fonts.bodyExtraBold, color: '#FFFFFF' },
  name: { fontSize: 17.5, fontFamily: fonts.bodyExtraBold, color: colors.ink },
  phone: { marginTop: 2, fontSize: 13.5, fontFamily: fonts.bodyMedium, color: colors.body },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, paddingHorizontal: 20, borderTopWidth: 1, borderTopColor: colors.greyChipBg },
  rowIcon: { width: 28, alignItems: 'center' },
  rowLabel: { fontSize: 16, fontFamily: fonts.bodyExtraBold, color: colors.ink },
  rowSub: { marginTop: 2, fontSize: 12.5, fontFamily: fonts.bodyMedium, color: colors.bodyMuted },
  deleteBtn: { marginTop: 14, alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 12 },
  deleteLabel: { fontSize: 12.5, fontFamily: fonts.bodyBold, color: colors.muted, textDecorationLine: 'underline' },
  version: { marginTop: 6, textAlign: 'center', fontSize: 11, color: colors.faint },
});
