import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, fonts } from '../../theme';
import { Coords } from '../../utils/location';
import { alongPath, metresBetween, pathBetween, snapToRoute } from '../../utils/routeGeometry';

/** The rider is drawn on the route line when the phone's position is this close to it. */
const ON_ROUTE_M = 40;
/** A bigger leap than this isn't driving (a first fix, or a long gap), so the marker jumps. */
const JUMP_M = 800;
/** Slightly under the 3 s between updates, so the bike keeps moving rather than stopping and starting. */
const GLIDE_MS = 2800;
const FRAME_MS = 40;

const RIDER_ICON = require('../../../assets/tracking/rider.png');
const DROPOFF_ICON = require('../../../assets/tracking/dropoff.png');

// Shops and restaurants are switched off so the map shows only streets, the rider and the customer.
const MAP_STYLE = [{ featureType: 'poi.business', stylers: [{ visibility: 'off' }] }];

type Position = Coords & { heading: number | null };

interface Spot {
  point: Coords;
  bearing: number;
}

const latLng = (c: Coords) => ({ latitude: c.lat, longitude: c.lng });

/** Moves the marker smoothly from its last spot to each new position, along the road where the route is known. */
function useGlidingRider(rider: Position | null, route: Coords[]): Spot | null {
  const [shown, setShown] = useState<Spot | null>(null);
  const current = useRef<Spot | null>(null);
  const latest = useRef({ route, heading: rider?.heading ?? null });
  latest.current = { route, heading: rider?.heading ?? null };
  const lat = rider?.lat;
  const lng = rider?.lng;

  useEffect(() => {
    const move = (next: Spot | null) => {
      current.current = next;
      setShown(next);
    };
    if (lat === undefined || lng === undefined) {
      move(null);
      return;
    }
    const raw = { lat, lng };
    const onRoute = snapToRoute(latest.current.route, raw);
    const target = onRoute && onRoute.offset <= ON_ROUTE_M ? onRoute.point : raw;
    const from = current.current;
    if (!from || metresBetween(from.point, target) > JUMP_M) {
      move({ point: target, bearing: latest.current.heading ?? from?.bearing ?? 0 });
      return;
    }
    // A couple of metres is GPS noise while standing still.
    if (metresBetween(from.point, target) < 3) return;

    const path = pathBetween(latest.current.route, from.point, target, ON_ROUTE_M);
    const start = Date.now();
    let drawn = 0;
    let frame = 0;
    const tick = () => {
      const now = Date.now();
      const fraction = Math.min(1, (now - start) / GLIDE_MS);
      if (fraction === 1 || now - drawn >= FRAME_MS) {
        drawn = now;
        const step = alongPath(path, fraction);
        move({ point: step.point, bearing: step.bearing ?? current.current?.bearing ?? 0 });
      }
      if (fraction < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lat, lng]);

  return shown;
}

/** The dark "ETA : 12 MINS" tag under the drop-off pin. */
function PinLabel({ at, text }: { at: Coords; text: string }) {
  // Android draws a custom marker as a picture; it only needs re-drawing for a moment after it appears.
  const [drawing, setDrawing] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setDrawing(false), 800);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Marker coordinate={latLng(at)} anchor={{ x: 0.5, y: 0 }} tracksViewChanges={drawing} tappable={false} zIndex={2}>
      <View style={styles.labelWrap} collapsable={false}>
        <View style={styles.label}>
          <Text style={styles.labelText} numberOfLines={1} allowFontScaling={false}>{text}</Text>
        </View>
      </View>
    </Marker>
  );
}

interface Props {
  destination: Coords;
  rider: Position | null;
  /** Road line from the rider to the drop-off; empty before pickup. */
  route: Coords[];
  label: string | null;
  /** Height covered by the bottom panel, so nothing important hides behind it. */
  bottomPadding: number;
}

export default function TrackingMap({ destination, rider, route, label, bottomPadding }: Props) {
  const mapRef = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  // The camera keeps both ends in view until the customer moves the map themselves.
  const [following, setFollowing] = useState(true);
  const spot = useGlidingRider(rider, route);

  const frame = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!rider) {
      map.animateToRegion({ ...latLng(destination), latitudeDelta: 0.01, longitudeDelta: 0.01 }, 600);
      return;
    }
    const ahead = snapToRoute(route, rider);
    const points = [rider, destination, ...(ahead ? route.slice(ahead.nextIndex) : [])];
    map.fitToCoordinates(points.map(latLng), { edgePadding: { top: 60, right: 50, bottom: 60, left: 50 }, animated: true });
  }, [destination, rider, route]);

  const frameRef = useRef(frame);
  frameRef.current = frame;
  useEffect(() => {
    if (ready && following) frameRef.current();
  }, [ready, following, rider?.lat, rider?.lng, destination.lat, destination.lng, route.length, bottomPadding]);

  // Only the part of the route still to be ridden is drawn.
  let line: Coords[] = [];
  if (spot && route.length > 1) {
    const here = snapToRoute(route, spot.point);
    line = here ? [here.offset <= ON_ROUTE_M ? spot.point : here.point, ...route.slice(here.nextIndex)] : route;
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_GOOGLE}
        initialRegion={{ ...latLng(destination), latitudeDelta: 0.02, longitudeDelta: 0.02 }}
        customMapStyle={MAP_STYLE}
        // react-native-maps 1.27 crashes (null map) if padding arrives after the view is laid out but before the Google map is
        // ready, which happens here when the bottom panel is measured. So padding is only passed once onMapReady has fired.
        mapPadding={ready ? { top: 0, right: 0, bottom: bottomPadding, left: 0 } : undefined}
        maxZoomLevel={17}
        pitchEnabled={false}
        rotateEnabled={false}
        showsCompass={false}
        toolbarEnabled={false}
        moveOnMarkerPress={false}
        onMapReady={() => setReady(true)}
        onPanDrag={() => setFollowing(false)}
        onRegionChangeComplete={(_, details) => details?.isGesture && setFollowing(false)}
      >
        {line.length > 1 && (
          <Polyline coordinates={line.map(latLng)} strokeColor={colors.primaryMid} strokeWidth={5} />
        )}
        <Marker coordinate={latLng(destination)} image={DROPOFF_ICON} anchor={{ x: 0.5, y: 0.96 }} tracksViewChanges={false} tappable={false} zIndex={1} />
        {!!label && <PinLabel key={label} at={destination} text={label} />}
        {spot && (
          <Marker
            coordinate={latLng(spot.point)}
            image={RIDER_ICON}
            anchor={{ x: 0.5, y: 0.5 }}
            flat
            rotation={spot.bearing}
            tracksViewChanges={false}
            tappable={false}
            zIndex={3}
          />
        )}
      </MapView>

      {!following && (
        <Pressable onPress={() => setFollowing(true)} style={[styles.recentre, { bottom: bottomPadding + 12 }]} accessibilityLabel="Show the whole delivery">
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.primary} strokeWidth={2.2} strokeLinecap="round">
            <Circle cx={12} cy={12} r={6} />
            <Circle cx={12} cy={12} r={1.5} />
            <Path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
          </Svg>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  labelWrap: { width: 160, height: 40, alignItems: 'center', paddingTop: 6 },
  label: { height: 30, paddingHorizontal: 12, borderRadius: 4, backgroundColor: colors.ink, justifyContent: 'center' },
  labelText: { fontSize: 13, fontFamily: fonts.bodyExtraBold, color: '#FFF' },
  recentre: {
    position: 'absolute', right: 12, width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFF',
    alignItems: 'center', justifyContent: 'center', elevation: 4,
  },
});
