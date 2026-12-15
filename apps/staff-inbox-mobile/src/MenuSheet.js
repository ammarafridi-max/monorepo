import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import BottomSheet from './BottomSheet.js';
import { sections } from './navigation.js';
import { useStyles, useTheme } from './theme.js';

export default function MenuSheet({ visible, groups, activeKey, onSelect, onClose }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ gap: 14 }}>
        {groups.map((group) => (
          <View key={group.label} style={{ gap: 2 }}>
            <Text accessibilityRole="header" style={local.group}>{group.label}</Text>
            {group.items.map((key) => {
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
          </View>
        ))}
      </View>
    </BottomSheet>
  );
}

const makeLocal = (colors) => ({
  group: { color: colors.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, paddingHorizontal: 8, paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 12 },
  rowActive: { backgroundColor: colors.wash },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '600' },
});
