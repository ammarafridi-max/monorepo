import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from './theme.js';

export { BlurTargetView } from 'expo-blur';

export default function Glass({ target, style, children }) {
  const { colors, dark } = useTheme();
  return (
    <BlurView intensity={dark ? 45 : 60} tint={dark ? 'dark' : 'light'} blurMethod="dimezisBlurViewSdk31Plus"
      blurTarget={target} blurReductionFactor={4} style={[clip.view, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.glass }]} />
      {children}
    </BlurView>
  );
}

const clip = StyleSheet.create({ view: { overflow: 'hidden' } });
