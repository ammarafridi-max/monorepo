import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Pause, Play } from 'lucide-react-native';
import { useStyles, useTheme } from './theme.js';

const rates = [1, 1.5, 2];
const barCount = 32;
const linkLife = 240_000;
let playing = null;

export function stopVoiceNotes() {
  playing?.pause();
  playing = null;
}

export function clock(seconds) {
  const whole = Math.max(0, Math.round(seconds || 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function waveform(seed) {
  let value = [...String(seed)].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  return Array.from({ length: barCount }, () => {
    value = (value * 1103515245 + 12345) >>> 0;
    return 0.25 + ((value >>> 8) % 1000) / 1333;
  });
}

export default function VoiceNote({ item, link, onError }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const player = useAudioPlayer(null, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  const [loading, setLoading] = useState(false);
  const [rate, setRate] = useState(1);
  const [width, setWidth] = useState(0);
  const loadedAt = useRef(0);
  const bars = useMemo(() => waveform(item.id), [item.id]);

  useEffect(() => () => {
    if (playing === player) playing = null;
  }, [player]);

  async function load() {
    const uri = item.localUri ?? await link();
    const resumeAt = status.currentTime;
    player.replace({ uri });
    loadedAt.current = Date.now();
    if (resumeAt > 0) await player.seekTo(resumeAt);
  }

  async function toggle() {
    if (item.pending && !item.localUri) return;
    if (status.playing) {
      player.pause();
      return;
    }
    setLoading(true);
    try {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      if (!loadedAt.current || (!item.localUri && Date.now() - loadedAt.current > linkLife)) await load();
      if (playing && playing !== player) playing.pause();
      playing = player;
      if (status.duration && status.currentTime >= status.duration - 0.25) await player.seekTo(0);
      player.setPlaybackRate(rate);
      player.play();
    } catch (err) {
      onError(err.message || 'The voice message could not be played.');
    } finally {
      setLoading(false);
    }
  }

  function changeRate() {
    const next = rates[(rates.indexOf(rate) + 1) % rates.length];
    setRate(next);
    if (loadedAt.current) player.setPlaybackRate(next);
  }

  function seek(event) {
    if (!loadedAt.current || !status.duration || !width) return;
    const share = Math.min(1, Math.max(0, event.nativeEvent.locationX / width));
    void player.seekTo(share * status.duration);
  }

  const duration = status.duration || item.media?.seconds || 0;
  const progress = duration ? Math.min(1, status.currentTime / duration) : 0;
  const started = status.playing || status.currentTime > 0;
  const busy = loading || (status.playing && status.isBuffering);
  return (
    <View style={local.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={status.playing ? 'Pause voice message' : 'Play voice message'}
        onPress={() => { void toggle(); }} hitSlop={6} style={({ pressed }) => [local.play, pressed && { opacity: 0.8 }]}>
        {busy ? <ActivityIndicator color={colors.canvas} />
          : status.playing ? <Pause size={18} color={colors.canvas} fill={colors.canvas} strokeWidth={2} />
            : <Play size={18} color={colors.canvas} fill={colors.canvas} strokeWidth={2} style={{ marginLeft: 2 }} />}
      </Pressable>
      <View style={local.body}>
        <Pressable accessibilityRole="adjustable" accessibilityLabel="Voice message position"
          accessibilityValue={{ min: 0, max: Math.round(duration), now: Math.round(status.currentTime) }}
          onPress={seek} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={local.wave}>
          {bars.map((height, index) => (
            <View key={index} style={[local.bar, { height: 4 + height * 20 },
              { backgroundColor: index / barCount < progress ? colors.teal : colors.mountain }]} />
          ))}
        </Pressable>
        <View style={local.meta}>
          <Text style={local.time}>{started ? clock(status.currentTime) : duration ? clock(duration) : 'Voice message'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Playback speed ${rate} times`} onPress={changeRate} hitSlop={8}
            style={local.rate}>
            <Text style={local.rateText}>{rate}×</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const makeLocal = (colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, width: 236, paddingVertical: 2 },
  play: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 4 },
  wave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 26 },
  bar: { width: 3, borderRadius: 1.5 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  time: { color: colors.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  rate: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: 9, backgroundColor: colors.tile },
  rateText: { color: colors.ink, fontSize: 11, fontWeight: '700' },
});
