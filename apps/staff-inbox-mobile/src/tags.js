import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from './theme.js';

export const tagColorKeys = ['teal', 'blue', 'green', 'amber', 'red', 'purple', 'grey'];

const palette = {
  light: {
    teal: ['#DDF1EF', '#0E7C77'], blue: ['#E1ECFA', '#2459A8'], green: ['#E3F4E9', '#1E7B45'], amber: ['#FBEFD9', '#9A5B00'],
    red: ['#FBE3E3', '#B02A2A'], purple: ['#EEE6FA', '#6A3DB0'], grey: ['#E9EDF0', '#4B5B69'],
  },
  dark: {
    teal: ['#123B3C', '#5FD0C8'], blue: ['#16304F', '#8DB8F2'], green: ['#16382A', '#7ED6A0'], amber: ['#3D2E12', '#F2C26B'],
    red: ['#42201F', '#F29A9A'], purple: ['#2E2148', '#C4A8F2'], grey: ['#25313B', '#B4C2CD'],
  },
};

export function useTagColor(key) {
  const { dark } = useTheme();
  const [background, foreground] = (dark ? palette.dark : palette.light)[key] ?? palette.light.grey;
  return { background, foreground };
}

export function TagPill({ tag, small = false }) {
  const { background, foreground } = useTagColor(tag.color);
  return (
    <View style={{ backgroundColor: background, borderRadius: 10, paddingHorizontal: small ? 7 : 10, paddingVertical: small ? 1 : 3 }}>
      <Text numberOfLines={1} style={{ color: foreground, fontSize: small ? 11 : 13, fontWeight: '700', maxWidth: 120 }}>{tag.name}</Text>
    </View>
  );
}

export function TagRow({ tags, limit = 2, small = true }) {
  const { colors } = useTheme();
  if (!tags?.length) return null;
  const shown = tags.slice(0, limit);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'nowrap' }}>
      {shown.map((tag) => <TagPill key={tag.id} tag={tag} small={small} />)}
      {tags.length > shown.length && (
        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>+{tags.length - shown.length}</Text>
      )}
    </View>
  );
}
