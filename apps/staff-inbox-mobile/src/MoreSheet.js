import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import BottomSheet from './BottomSheet.js';
import { sections } from './navigation.js';
import { useStyles, useTheme } from './theme.js';

export default function MoreSheet({ visible, items, activeKey, onSelect, onClose }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <BottomSheet visible={visible} title="More" onClose={onClose}>
      {items.map((key) => {
        const { label, icon: Icon } = sections[key];
        const active = key === activeKey;
        return (
          <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: active }}
            onPress={() => onSelect(key)}
            style={({ pressed }) => [local.row, active && local.rowActive, pressed && { opacity: 0.7 }]}>
            <View style={local.icon}>
              <Icon size={20} color={colors.tealText} strokeWidth={2} />
            </View>
            <Text style={local.label} numberOfLines={1}>{label}</Text>
            <ChevronRight size={18} color={colors.muted} strokeWidth={2} />
          </Pressable>
        );
      })}
    </BottomSheet>
  );
}

const makeLocal = (colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 12 },
  rowActive: { backgroundColor: colors.wash },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '600' },
});
