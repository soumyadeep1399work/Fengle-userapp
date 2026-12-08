import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import Svg, { Path } from 'react-native-svg';
import { colors, fonts } from '../../theme';
import { MakingVideo as MakingVideoSource } from '../../api/media';

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#FFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      {muted ? <Path d="M16 9.5l5 5M21 9.5l-5 5" /> : <Path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" />}
    </Svg>
  );
}

interface Props {
  video: MakingVideoSource;
  /** "ETA : 25 MINS", or null. */
  label: string | null;
  /** Height covered by the bottom panel. */
  bottomPadding: number;
}

/** While the kitchen is cooking: the admin's "how your food is made" video, looping and silent until the customer taps sound. */
export default function MakingVideo({ video, label, bottomPadding }: Props) {
  const [muted, setMuted] = useState(true);
  const player = useVideoPlayer({ uri: video.url, useCaching: true }, (p) => {
    p.loop = true;
    p.muted = true;
    // Plays alongside the customer's own music instead of stopping it.
    p.audioMixingMode = 'mixWithOthers';
    p.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  function toggleSound() {
    const next = !muted;
    player.muted = next;
    setMuted(next);
  }

  return (
    <View style={styles.fill}>
      {!!video.posterUrl && status !== 'readyToPlay' && (
        <Image source={{ uri: video.posterUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      )}
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        // The panel slides over the video, so it must be a texture (a surface view would draw on top of it on Android).
        surfaceType="textureView"
      />
      <View style={[styles.overlay, { paddingBottom: bottomPadding + 14 }]} pointerEvents="box-none">
        {!!label && (
          <View style={styles.eta}>
            <Text style={styles.etaText}>{label}</Text>
          </View>
        )}
        <View style={{ flex: 1 }} pointerEvents="none" />
        <View style={styles.bottomRow} pointerEvents="box-none">
          <View style={styles.caption}>
            <Text style={styles.captionText}>Your food is being made fresh</Text>
          </View>
          <Pressable onPress={toggleSound} hitSlop={10} style={styles.sound} accessibilityLabel={muted ? 'Turn sound on' : 'Turn sound off'}>
            <SoundIcon muted={muted} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, backgroundColor: colors.ink },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', paddingTop: 14, paddingHorizontal: 14 },
  eta: { paddingHorizontal: 12, height: 30, borderRadius: 4, backgroundColor: 'rgba(37,28,33,0.85)', justifyContent: 'center' },
  etaText: { fontSize: 13, fontFamily: fonts.bodyExtraBold, color: '#FFF' },
  bottomRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  caption: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: 'rgba(37,28,33,0.7)' },
  captionText: { fontSize: 12.5, fontFamily: fonts.bodyBold, color: '#FFF' },
  sound: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(37,28,33,0.7)', alignItems: 'center', justifyContent: 'center' },
});
