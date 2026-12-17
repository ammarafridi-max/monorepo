import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { roleName } from './OrganizationSheet.js';
import { Avatar, initialsOf, TextButton, useUiStyles } from './ui.js';
import { appearances, useStyles, useTheme } from './theme.js';
import { useBottomInset } from './layout.js';

const pushText = {
  enabled: 'On', disabled: 'Off', settings: 'Off in phone settings', error: 'Could not turn on', 'build-required': 'Not available in this build',
};
const appearanceNames = { system: 'Automatic', light: 'Light', dark: 'Dark' };

function Row({ label, value, children }) {
  const local = useStyles(makeLocal);
  return (
    <View style={local.row}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={local.rowLabel}>{label}</Text>
        {value && <Text style={local.rowValue}>{value}</Text>}
      </View>
      {children}
    </View>
  );
}

function AppearancePicker() {
  const { appearance, setAppearance } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <View style={local.segments} accessibilityRole="radiogroup">
      {appearances.map((option) => {
        const selected = option === appearance;
        return (
          <Pressable key={option} accessibilityRole="radio" accessibilityState={{ selected }}
            onPress={() => setAppearance(option)} style={[local.segment, selected && local.segmentSelected]}>
            <Text style={[local.segmentText, selected && local.segmentTextSelected]}>{appearanceNames[option]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function Account({ user, organization, expiresAt, pushState, enablePush, signOut }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const [leaving, setLeaving] = useState(false);
  const bottomInset = useBottomInset();
  return (
    <ScrollView contentContainerStyle={[local.page, { paddingBottom: bottomInset + 16 }]}>
      <Text accessibilityRole="header" style={[styles.title, local.title]}>Account</Text>
      <View style={[local.card, local.profile]}>
        <Avatar label={initialsOf(user?.name || user?.email)} size={44} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={local.name} numberOfLines={1}>{user?.name || 'Staff member'}</Text>
          <Text style={local.email} numberOfLines={1}>{user?.email}</Text>
        </View>
      </View>
      <View style={local.card}>
        <Row label="Organization" value={organization ? `${organization.name} · ${roleName(organization.role)}` : null} />
        <View style={local.divider} />
        <Row label="Notifications" value={pushText[pushState] ?? 'Checking…'}>
          {['disabled', 'error'].includes(pushState) && <TextButton title="Turn on" onPress={enablePush} />}
          {pushState === 'settings' && <TextButton title="Settings" onPress={() => { void Linking.openSettings(); }} />}
        </Row>
        <View style={local.divider} />
        <Row label="Signed in until"
          value={expiresAt ? new Date(expiresAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : null} />
      </View>
      <Text style={local.section}>Appearance</Text>
      <View style={[local.card, local.appearance]}>
        <AppearancePicker />
      </View>
      <View style={[local.card, local.signOut]}>
        <TextButton title={leaving ? 'Signing out…' : 'Sign out'} tone="danger" disabled={leaving}
          onPress={async () => { setLeaving(true); await signOut(); }} />
      </View>
    </ScrollView>
  );
}

const makeLocal = (colors) => ({
  page: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28, gap: 12 },
  title: { marginBottom: 2, paddingHorizontal: 4 },
  card: { backgroundColor: colors.paper, borderRadius: 14, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  name: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  email: { color: colors.muted, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 },
  rowLabel: { color: colors.muted, fontSize: 12 },
  rowValue: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.line },
  section: { color: colors.muted, fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 4, paddingHorizontal: 4 },
  appearance: { paddingVertical: 10 },
  segments: { flexDirection: 'row', backgroundColor: colors.canvas, borderRadius: 10, padding: 3 },
  segment: { flex: 1, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segmentSelected: { backgroundColor: colors.teal },
  segmentText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  segmentTextSelected: { color: colors.onTeal },
  signOut: { alignItems: 'center', paddingVertical: 12 },
});
