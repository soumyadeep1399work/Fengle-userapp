import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Image, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import Svg, { Path } from 'react-native-svg';
import { MediaSlide } from '../api/media';
import { imageSource } from '../utils/images';

/** How long a photo stays before the next slide. */
const PHOTO_MS = 3500;

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#FFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      {muted ? <Path d="M16 9.5l5 5M21 9.5l-5 5" /> : <Path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" />}
    </Svg>
  );
}

/** One video slide. Each has its own player (Android can't share one between views); it only plays while it is the slide in view. */
function VideoSlide({ slide, active, paused, muted, loop, onEnd }: {
  slide: MediaSlide;
  /** This is the slide in view. */
  active: boolean;
  /** Held still (sheet closing, banner scrolled away, screen out of view); playback carries on from here afterwards. */
  paused: boolean;
  muted: boolean;
  loop: boolean;
  onEnd: () => void;
}) {
  const player = useVideoPlayer({ uri: slide.url, useCaching: true }, (p) => {
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers';
  });
  const [firstFrame, setFirstFrame] = useState(false);
  // The native listener is set up once; the ref always calls the latest onEnd (which knows the current slide).
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  const activeRef = useRef(active);
  activeRef.current = active;
  const loopRef = useRef(loop);
  loopRef.current = loop;

  useEffect(() => {
    player.loop = loop;
  }, [player, loop]);
  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);
  // Coming into view as the next slide starts it from the beginning; a pause and resume just carries on.
  useEffect(() => {
    if (active) player.currentTime = 0;
  }, [player, active]);
  useEffect(() => {
    if (active && !paused) player.play();
    else player.pause();
  }, [player, active, paused]);
  useEventListener(player, 'playToEnd', () => {
    if (activeRef.current && !loopRef.current) endRef.current();
  });

  return (
    <View style={StyleSheet.absoluteFill}>
      {!!slide.posterUrl && !firstFrame && <Image source={{ uri: slide.posterUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        // Inside a sliding pager and a sheet: a texture view keeps the picture inside its slide on Android.
        surfaceType="textureView"
        onFirstFrameRender={() => setFirstFrame(true)}
      />
    </View>
  );
}

interface Props {
  slides: MediaSlide[];
  height: number;
  /** False while the sheet is closing, so nothing keeps playing. */
  playing: boolean;
  /** Hide the sound button (the Home banner plays silent). */
  showSound?: boolean;
  /** Called when a slide is tapped; without it the slides aren't tappable. */
  onPressSlide?: (slide: MediaSlide) => void;
}

/** The dish's photos and videos, one after another: photos for a few seconds, videos to their end, then round again. */
export default function MediaSlideshow({ slides, height, playing, showSound = true, onPressSlide }: Props) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const list = useRef<FlatList<MediaSlide>>(null);
  // A finger on the slideshow stops the automatic turning for this opening of the sheet.
  const [touched, setTouched] = useState(false);
  const hasVideo = slides.some((s) => s.kind === 'video');
  const single = slides.length <= 1;

  function goTo(next: number) {
    if (!width || slides.length < 2) return;
    const i = (next + slides.length) % slides.length;
    list.current?.scrollToOffset({ offset: i * width, animated: true });
    setIndex(i);
  }

  // A new list (the Home banner refetches) may be shorter than where we were.
  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [slides.length, index]);

  // Photos turn on a timer; videos turn when they end (see VideoSlide).
  const current = slides[index];
  useEffect(() => {
    if (!playing || touched || single || current?.kind !== 'photo') return;
    const timer = setTimeout(() => goTo(index + 1), PHOTO_MS);
    return () => clearTimeout(timer);
  }, [playing, touched, single, current?.kind, index, width]);

  function onScrollEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!width) return;
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  }

  if (!slides.length) {
    return <LinearGradient colors={['#EEE4FA', '#D2BEEF']} style={{ height }} />;
  }

  return (
    <View style={{ height }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <FlatList
          ref={list}
          data={slides}
          keyExtractor={(s) => s.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={() => setTouched(true)}
          onMomentumScrollEnd={onScrollEnd}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          renderItem={({ item, index: i }) => (
            <Pressable style={{ width, height }} disabled={!onPressSlide} onPress={() => onPressSlide?.(item)}>
              {item.kind === 'video' ? (
                <VideoSlide
                  slide={item}
                  active={i === index}
                  paused={!playing}
                  muted={muted}
                  // A lone video, or one the customer is looking at by hand, just loops.
                  loop={single || touched}
                  onEnd={() => goTo(index + 1)}
                />
              ) : (
                <Image source={imageSource(item.url, 1080)} style={StyleSheet.absoluteFill} resizeMode="cover" />
              )}
            </Pressable>
          )}
        />
      )}

      {slides.length > 1 && (
        <View style={styles.dots} pointerEvents="none">
          {slides.map((s, i) => (
            <View key={s.id} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
      )}
      {showSound && hasVideo && (
        <Pressable onPress={() => setMuted((m) => !m)} hitSlop={10} style={styles.sound} accessibilityLabel={muted ? 'Turn sound on' : 'Turn sound off'}>
          <SoundIcon muted={muted} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { position: 'absolute', bottom: 10, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.55)' },
  dotOn: { width: 16, backgroundColor: '#FFF' },
  sound: { position: 'absolute', top: 10, right: 10, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(37,28,33,0.6)', alignItems: 'center', justifyContent: 'center' },
});
