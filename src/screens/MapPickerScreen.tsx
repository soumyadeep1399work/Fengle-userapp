import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { colors, fonts, radii } from '../theme';
import { BackChevronIcon, PinIcon, SearchIcon } from '../components/Icons';
import PrimaryButton from '../components/PrimaryButton';
import { Coords, getCurrentCoords, reverseGeocode } from '../utils/location';
import { PlaceResult, getPlaceCoords, newSessionToken, searchPlaces } from '../utils/googlePlaces';

type Props = NativeStackScreenProps<RootStackParamList, 'MapPicker'>;

// Newtown, Kolkata — where Phase 1 launches — used only when there's no
// existing pin and the phone's location isn't available.
const FALLBACK: Coords = { lat: 22.58, lng: 88.47 };
const PIN_SIZE = 44;
// Roughly street level.
const DELTA = 0.006;

function regionFor(c: Coords): Region {
  return { latitude: c.lat, longitude: c.lng, latitudeDelta: DELTA, longitudeDelta: DELTA };
}

export default function MapPickerScreen({ navigation, route }: Props) {
  const start = route.params ? { lat: route.params.lat, lng: route.params.lng } : null;
  const mapRef = useRef<MapView>(null);
  const requestId = useRef(0);
  // Built once so a re-render never snaps the map back to where it started.
  const [initialRegion] = useState(() => regionFor(start ?? FALLBACK));
  const sessionRef = useRef(newSessionToken());
  const [center, setCenter] = useState<Coords>(start ?? FALLBACK);
  const [address, setAddress] = useState('');
  const [resolving, setResolving] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [locating, setLocating] = useState(false);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const centerRef = useRef<Coords>(start ?? FALLBACK);
  const skipNextSearch = useRef(false);

  // Search-as-you-type, debounced; results are biased towards where the map is.
  useEffect(() => {
    const q = query.trim();
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return;
    }
    if (q.length < 3) {
      setResults([]);
      setSearching(false);
      setSearchFailed(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchFailed(false);
      try {
        const found = await searchPlaces(q, centerRef.current, sessionRef.current, controller.signal);
        if (!controller.signal.aborted) setResults(found);
      } catch {
        if (!controller.signal.aborted) {
          setResults([]);
          setSearchFailed(true);
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // Android's back button hides the keyboard without blurring the input.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => setSearchFocused(false));
    return () => sub.remove();
  }, []);

  async function handlePickResult(r: PlaceResult) {
    skipNextSearch.current = true;
    setQuery(r.title);
    setResults([]);
    Keyboard.dismiss();
    try {
      goTo(await getPlaceCoords(r.id, sessionRef.current));
      sessionRef.current = newSessionToken();
    } catch {
      Alert.alert('Couldn’t open that place', 'Please try another search, or drag the map to place the pin.');
    }
  }

  const resolve = useCallback(async (c: Coords) => {
    const id = ++requestId.current;
    setResolving(true);
    const text = await reverseGeocode(c);
    if (id === requestId.current) {
      setAddress(text);
      setResolving(false);
    }
  }, []);

  const goTo = useCallback((c: Coords) => {
    mapRef.current?.animateToRegion(regionFor(c), 350);
  }, []);

  function handleRegionChange(r: Region) {
    const c = { lat: r.latitude, lng: r.longitude };
    centerRef.current = c;
    setCenter(c);
    resolve(c);
  }

  function handleMapReady() {
    setMapReady(true);
    resolve(centerRef.current);
    // With no starting pin, jump to the user's location if permission was already granted.
    if (!start) {
      getCurrentCoords({ silent: true }).then(goTo).catch(() => {});
    }
  }

  async function handleMyLocation() {
    setLocating(true);
    try {
      goTo(await getCurrentCoords());
    } catch (e) {
      Alert.alert('Location unavailable', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setLocating(false);
    }
  }

  function handleConfirm() {
    // popTo returns to the Add address screen already in the stack (keeping
    // what was typed, and the edit id) instead of pushing a second copy.
    navigation.popTo(
      'AddAddress',
      { picked: { lat: center.lat, lng: center.lng, address } },
      { merge: true }
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8}><BackChevronIcon size={19} /></Pressable>
        <Text style={styles.headerTitle}>Choose on map</Text>
      </View>

      <View style={styles.mapWrap}>
        <MapView
          ref={mapRef}
          provider={PROVIDER_GOOGLE}
          style={styles.web}
          initialRegion={initialRegion}
          onMapReady={handleMapReady}
          onRegionChangeComplete={handleRegionChange}
          rotateEnabled={false}
          pitchEnabled={false}
          toolbarEnabled={false}
          showsCompass={false}
          showsMyLocationButton={false}
        />

        {!mapReady && (
          <View style={styles.mapOverlay}>
            <ActivityIndicator color={colors.primary} />
          </View>
        )}

        {mapReady && (
          <>
            <View pointerEvents="none" style={styles.pinAnchor}>
              <View style={styles.pin}>
                <PinIcon size={PIN_SIZE} color={colors.primary} strokeWidth={2.2} />
              </View>
            </View>

            {!searchFocused && (
              <Pressable onPress={handleMyLocation} disabled={locating} style={styles.locateBtn}>
                <Text style={styles.locateLabel}>{locating ? 'Finding you…' : 'Use my location'}</Text>
              </Pressable>
            )}

            <View style={styles.searchWrap}>
              <View style={styles.searchBar}>
                <SearchIcon />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  placeholder="Search area, street or landmark"
                  placeholderTextColor={colors.faint}
                  returnKeyType="search"
                  autoCorrect={false}
                  style={styles.searchInput}
                />
                {searching && <ActivityIndicator size="small" color={colors.primary} />}
                {!!query && !searching && (
                  <Pressable
                    onPress={() => {
                      setQuery('');
                      setResults([]);
                    }}
                    hitSlop={10}
                  >
                    <Text style={styles.clearLabel}>✕</Text>
                  </Pressable>
                )}
              </View>

              {searchFocused && query.trim().length >= 3 && !searching && (
                <View style={styles.resultsCard}>
                  {results.map((r, i) => (
                    <Pressable
                      key={r.id}
                      onPress={() => handlePickResult(r)}
                      style={[styles.resultRow, i < results.length - 1 && styles.resultRowBorder]}
                    >
                      <Text style={styles.resultTitle} numberOfLines={1}>{r.title}</Text>
                      {!!r.subtitle && <Text style={styles.resultSub} numberOfLines={1}>{r.subtitle}</Text>}
                    </Pressable>
                  ))}
                  {results.length === 0 && (
                    <Text style={styles.resultsEmpty}>
                      {searchFailed
                        ? 'Search is unavailable right now. You can still drag the map to place the pin.'
                        : 'No places found. Try a nearby landmark or area.'}
                    </Text>
                  )}
                </View>
              )}
            </View>
          </>
        )}
      </View>

      {!searchFocused && (
        <View style={styles.sheet}>
          <Text style={styles.sheetEyebrow}>Delivering to this pin</Text>
          <Text style={styles.sheetAddress} numberOfLines={2}>
            {resolving ? 'Finding address…' : address || 'Address not found — you can still use this spot and type the details.'}
          </Text>
          <PrimaryButton label="Confirm location" disabled={!mapReady} onPress={handleConfirm} style={{ marginTop: 12 }} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.borderAlt },
  headerTitle: { fontFamily: fonts.heading, fontSize: 19, color: colors.ink },
  mapWrap: { flex: 1, backgroundColor: '#EFE9E4' },
  web: { flex: 1, backgroundColor: 'transparent' },
  mapOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 30 },
  mapFailedText: { fontSize: 13, lineHeight: 19, fontFamily: fonts.bodyBold, color: colors.bodyMuted, textAlign: 'center' },
  // The pin's tip (bottom-centre of the icon) sits exactly on the map centre.
  pinAnchor: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  pin: { marginBottom: PIN_SIZE * 0.875 },
  searchWrap: { position: 'absolute', left: 14, right: 14, top: 14 },
  searchBar: {
    height: 46, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderAlt,
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14,
    shadowColor: colors.ink, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 6, elevation: 3,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: fonts.bodyMedium, color: colors.ink, paddingVertical: 0 },
  clearLabel: { fontSize: 14, color: colors.mutedLight },
  resultsCard: {
    marginTop: 6, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderAlt,
    overflow: 'hidden', shadowColor: colors.ink, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 4,
  },
  resultRow: { paddingHorizontal: 14, paddingVertical: 11 },
  resultRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  resultTitle: { fontSize: 13.5, fontFamily: fonts.bodyBold, color: colors.ink },
  resultSub: { marginTop: 2, fontSize: 11.5, color: colors.mutedLight },
  resultsEmpty: { padding: 14, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  locateBtn: {
    position: 'absolute', right: 14, top: 68, height: 38, paddingHorizontal: 14, borderRadius: 99,
    backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderAlt, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.ink, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 3,
  },
  locateLabel: { fontSize: 12.5, fontFamily: fonts.bodyExtraBold, color: colors.primaryMid },
  sheet: { padding: 18, borderTopWidth: 1, borderTopColor: colors.borderAlt, backgroundColor: colors.surface },
  sheetEyebrow: { fontSize: 10.5, fontFamily: fonts.bodyBold, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  sheetAddress: { marginTop: 6, fontSize: 14, lineHeight: 20, fontFamily: fonts.bodyBold, color: colors.ink, minHeight: 40, borderRadius: radii.sm },
});
