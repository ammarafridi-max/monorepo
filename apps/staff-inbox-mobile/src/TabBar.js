import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OrganizationTile, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { menuScreens, sections, tabsFor } from './navigation.js';

const iconWeight = (active) => (active ? 2.3 : 1.8);

function Tab({ label, active, onPress, accessibilityLabel, children }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const color = active ? colors.tealText : colors.muted;
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress} style={({ pressed }) => [local.tab, pressed && { opacity: 0.6 }]}>
      <View style={local.icon}>{children(color)}</View>
      <Text numberOfLines={1} style={[local.label, { color }, active && local.labelActive]}>{label}</Text>
    </Pressable>
  );
}

export default function TabBar({ tab, setTab, organization, openSwitcher, openMenu }) {
  const local = useStyles(makeLocal);
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[local.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {tabsFor(organization?.key).map((key) => {
        if (key === 'organization') {
          return (
            <Tab key={key} label={organization?.name ?? 'Organization'} onPress={openSwitcher}
              accessibilityLabel={`Organization: ${organization?.name ?? 'none'}. Switch organization`}>
              {() => <OrganizationTile organizationKey={organization?.key} name={organization?.name} size={22} />}
            </Tab>
          );
        }
        const { label, icon: Icon } = sections[key];
        const active = key === 'menu' ? menuScreens(organization).includes(tab) : tab === key;
        return (
          <Tab key={key} label={label} active={active} onPress={key === 'menu' ? openMenu : () => setTab(key)}>
            {(color) => <Icon size={23} color={color} strokeWidth={active ? 2.3 : 1.8} />}
          </Tab>
        );
      })}
    </View>
  );
}

const makeLocal = (colors) => ({
  bar: {
    flexDirection: 'row', backgroundColor: colors.paper, borderTopWidth: 1, borderColor: colors.line,
    paddingTop: 8, paddingHorizontal: 4,
  },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 44 },
  icon: { height: 23, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, fontWeight: '500', maxWidth: '96%' },
  labelActive: { fontWeight: '700' },
});
