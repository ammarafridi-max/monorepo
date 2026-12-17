import React, { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OrganizationTile } from './ui.js';
import Glass from './Glass.js';
import { useStyles, useTheme } from './theme.js';
import { menuScreens, sections, tabsFor } from './navigation.js';
import { hasPending, tabCounters, usePendingCounts } from './pending.js';

function countText(value) {
  const count = Number(value);
  if (!(count > 0)) return null;
  return count > 99 ? '99+' : String(count);
}

function Tab({ label, icon: Icon, active, count, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const color = active ? colors.tealText : colors.muted;
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }}
      accessibilityLabel={count ? `${label}, ${count} pending` : label} onPress={onPress}
      style={({ pressed }) => [local.tab, active ? local.tabActive : local.tabIdle, pressed && { opacity: 0.7 }]}>
      <Icon size={22} color={color} strokeWidth={active ? 2.3 : 2} />
      {active && (
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={local.label}>{label}</Text>
      )}
      {count && <View style={local.badge}><Text style={local.badgeText}>{count}</Text></View>}
    </Pressable>
  );
}

export default function TabBar({ tab, setTab, organization, organizations, hubApi, openSwitcher, openMenu, blurTarget, onHeight }) {
  const local = useStyles(makeLocal);
  const insets = useSafeAreaInsets();
  const [foregrounded, setForegrounded] = useState(0);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') setForegrounded((count) => count + 1); });
    return () => listener.remove();
  }, []);
  const counts = usePendingCounts(hubApi, organizations, true, `${organization?.key}:${tab}:${foregrounded}`);
  const own = counts[organization?.key] ?? {};
  const elsewhere = Object.entries(counts).some(([key, value]) => key !== organization?.key && hasPending(value));
  const keys = tabsFor(organization?.key).filter((key) => key !== 'organization');

  return (
    <View pointerEvents="box-none" onLayout={(event) => onHeight?.(event.nativeEvent.layout.height)}
      style={[local.dock, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={local.shadow}>
        <Glass target={blurTarget} style={local.glass}>
          <View accessibilityRole="tablist" style={local.bar}>
            {keys.map((key) => {
              const { label, tabLabel, icon } = sections[key];
              const active = key === 'menu' ? menuScreens(organization).includes(tab) : tab === key;
              return (
                <Tab key={key} label={tabLabel ?? label} icon={icon} active={active} count={countText(own[tabCounters[key]])}
                  onPress={key === 'menu' ? openMenu : () => setTab(key)} />
              );
            })}
            <View style={local.divider} />
            <Pressable accessibilityRole="button" onPress={openSwitcher}
              accessibilityLabel={`${organization?.name ?? 'No organization'}${elsewhere ? ', work pending in other organizations' : ''}. Switch organization`}
              style={({ pressed }) => [local.organization, pressed && { opacity: 0.7 }]}>
              <OrganizationTile organizationKey={organization?.key} name={organization?.name} size={36} />
              {elsewhere && <View style={local.dot} />}
            </Pressable>
          </View>
        </Glass>
      </View>
    </View>
  );
}

const makeLocal = (colors) => ({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 8 },
  shadow: {
    borderRadius: 32,
    ...Platform.select({ ios: { shadowColor: '#14273A', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }, default: {} }),
  },
  glass: { borderRadius: 32, borderWidth: 1, borderColor: colors.glassEdge },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 64, paddingHorizontal: 7 },
  tab: { height: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  tabIdle: { width: 48 },
  tabActive: { flex: 1, minWidth: 48, gap: 6, paddingHorizontal: 13, backgroundColor: colors.wash },
  label: { flexShrink: 1, color: colors.tealText, fontSize: 13.5, fontWeight: '700' },
  badge: {
    position: 'absolute', top: 5, left: 26, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.paper, alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { color: colors.paper, fontSize: 10, fontWeight: '800' },
  divider: { width: 1, height: 28, backgroundColor: colors.line, marginHorizontal: 2 },
  organization: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute', top: 5, right: 5, width: 12, height: 12, borderRadius: 6,
    backgroundColor: colors.alert, borderWidth: 2, borderColor: colors.paper,
  },
});
