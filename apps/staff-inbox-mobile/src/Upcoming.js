import React from 'react';
import { Text, View } from 'react-native';
import { useStyles } from './theme.js';
import { useUiStyles } from './ui.js';

export default function Upcoming({ title, message }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  return (
    <View style={local.page}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <View style={local.empty}>
        <Text style={local.emptyTitle}>{title} are on the way</Text>
        <Text style={local.emptyText}>{message}</Text>
      </View>
    </View>
  );
}

const makeLocal = (colors) => ({
  page: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 80 },
  emptyTitle: { color: colors.ink, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
});
