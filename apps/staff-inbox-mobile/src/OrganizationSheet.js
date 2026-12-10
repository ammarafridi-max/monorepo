import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import BottomSheet from './BottomSheet.js';
import { OrganizationTile } from './ui.js';
import { useStyles, useTheme } from './theme.js';

const roleNames = { admin: 'Admin', agent: 'Agent' };

export function roleName(role) {
  return roleNames[role] ?? (role ? role[0].toUpperCase() + role.slice(1) : 'Member');
}

export default function OrganizationSheet({ visible, organizations, activeKey, onSelect, onClose }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <BottomSheet visible={visible} title="Switch organization" onClose={onClose}>
      {organizations.map((organization) => {
        const active = organization.key === activeKey;
        const available = organization.inbox;
        return (
          <Pressable key={organization.key} disabled={!available}
            accessibilityRole="button" accessibilityState={{ selected: active, disabled: !available }}
            onPress={() => onSelect(organization.key)}
            style={({ pressed }) => [local.row, active && local.rowActive, pressed && { opacity: 0.7 }]}>
            <OrganizationTile organizationKey={organization.key} name={organization.name} active={active} size={36} />
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={[local.name, !available && local.unavailable]} numberOfLines={1}>{organization.name}</Text>
              <Text style={local.role} numberOfLines={1}>
                {roleName(organization.role)}{available ? '' : ' · Inbox not in the app yet'}
              </Text>
            </View>
            {active && <Check size={18} color={colors.tealText} strokeWidth={2.6} style={local.check} />}
          </Pressable>
        );
      })}
    </BottomSheet>
  );
}

const makeLocal = (colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 12 },
  rowActive: { backgroundColor: colors.wash },
  name: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  unavailable: { color: colors.muted },
  role: { color: colors.muted, fontSize: 13 },
  check: { marginRight: 4 },
});
