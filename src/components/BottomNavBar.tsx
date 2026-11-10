import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radii } from '../theme';
import { NavAccountIcon, NavHomeIcon, NavOffersIcon, NavOrdersIcon } from './Icons';
import { RootStackParamList } from '../navigation/RootNavigator';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

type Active = 'home' | 'history' | 'offers' | 'fengle' | 'profile';

// The bar's own height before the device's bottom safe-area inset (paddingTop
// 8 + tab height 52 + base paddingBottom 8) — screens that float a "view
// cart" pill above this bar add their own insets.bottom on top of this.
export const BOTTOM_NAV_BASE_HEIGHT = 68;

// The Fengle tab (in the middle) shows the script logo instead of an icon and a word: it is the brand's own mark, kept in the app
// violet in both states, at a size that fits inside the tab without changing the bar's height.
const FENGLE_LOGO = require('../../assets/fengle-script.png');
const LOGO_WIDTH = 50;
const LOGO_HEIGHT = 32;

const TABS: { key: Active; label: string; route: keyof RootStackParamList; Icon?: typeof NavHomeIcon }[] = [
  { key: 'home', label: 'Home', route: 'Home', Icon: NavHomeIcon },
  { key: 'history', label: 'Orders', route: 'OrderHistory', Icon: NavOrdersIcon },
  { key: 'fengle', label: 'Fengle', route: 'Fengle' },
  { key: 'offers', label: 'Offers', route: 'Coupons', Icon: NavOffersIcon },
  { key: 'profile', label: 'Account', route: 'Account', Icon: NavAccountIcon },
];

// Rendered as a normal flex sibling (not absolutely positioned) so it
// participates in layout — the screen just gives the ScrollView above it
// flex:1, and this bar pads itself for the device's own gesture/button
// navigation bar via safe-area insets, rather than everyone hardcoding a
// bar height that varies per device.
export default function BottomNavBar({ active }: { active: Active }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();

  // Since React Navigation 7, navigate() pushes a NEW copy of a screen instead of going back to the one that is already
  // open, so tapping tabs piled up Home/Orders/Account copies and Back then walked through all of them. Home is always the
  // bottom of the stack: Home pops back to it, a tab opened from Home sits on top of it, and moving between tabs swaps the
  // tab on top. Back from any tab therefore lands on Home, and from Home it leaves the app.
  function onTab(route: keyof RootStackParamList) {
    const state = navigation.getState();
    const current = state.routes[state.index]?.name;
    if (route === current) return;
    if (route === 'Home') navigation.navigate('Home', undefined, { pop: true });
    else if (current === 'Home') navigation.navigate(route as any);
    else navigation.replace(route as any);
  }

  return (
    <View style={[styles.bar, { paddingBottom: 8 + insets.bottom }]}>
      {TABS.map(({ key, label, route, Icon }) => {
        const isActive = key === active;
        return (
          <Pressable
            key={key}
            onPress={() => onTab(route)}
            style={[styles.tab, isActive && styles.tabActive]}
            accessibilityRole="button"
            accessibilityLabel={label}
          >
            {Icon ? (
              <>
                <Icon color={isActive ? colors.primaryMid : colors.mutedLight} />
                <Text style={[styles.label, { color: isActive ? colors.primaryMid : colors.mutedLight }]}>{label}</Text>
              </>
            ) : (
              <Image source={FENGLE_LOGO} style={styles.logo} resizeMode="contain" accessibilityIgnoresInvertColors />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderAlt,
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    paddingHorizontal: 4,
    gap: 2,
  },
  tab: {
    flex: 1,
    height: 52,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabActive: {
    backgroundColor: colors.primaryTint,
  },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 10.5,
  },
  logo: {
    width: LOGO_WIDTH,
    height: LOGO_HEIGHT,
    tintColor: colors.primaryMid,
  },
});
