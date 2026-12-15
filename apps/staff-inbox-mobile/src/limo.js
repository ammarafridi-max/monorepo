import React from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { Chip } from './ui.js';
import { useStyles, useTheme } from './theme.js';

export function hasRole(organization, ...roles) {
  return roles.includes(organization?.role);
}

export function idOf(value) {
  return String(value?._id ?? value?.id ?? value ?? '');
}

export function vehicleName(vehicle) {
  return [vehicle?.brand, vehicle?.model].filter(Boolean).join(' ') || 'Vehicle';
}

export function namesOf(list, nameOf = (item) => item?.name) {
  return (list ?? []).map(nameOf).filter(Boolean).join(', ');
}

export function amount(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString(undefined, { maximumFractionDigits: 2 }) : null;
}

export function numberText(value) {
  return value === undefined || value === null ? '' : String(value);
}

export function validNumber(text, { min = 0, integer = false } = {}) {
  if (String(text).trim() === '') return false;
  const number = Number(text);
  return Number.isFinite(number) && number >= min && (!integer || Number.isInteger(number));
}

export function localPage(items, term, textOf) {
  const needle = term.trim().toLowerCase();
  const shown = needle ? items.filter((item) => textOf(item).toLowerCase().includes(needle)) : items;
  return { items: shown, total: shown.length, nextPage: null };
}

export async function listOrEmpty(request) {
  try {
    return (await request())?.data ?? [];
  } catch (err) {
    if (err.status === 404) return [];
    throw err;
  }
}

export function confirmAction({ title, message, action = 'Delete', onConfirm }) {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}

export const recentOptions = [
  { key: 'any', label: 'Any time', query: {} },
  ...[['24_hours', 'Last 24 hours', 1], ['7_days', 'Last 7 days', 7], ['30_days', 'Last 30 days', 30], ['90_days', 'Last 90 days', 90]]
    .map(([key, label, days]) => ({ key, label, query: () => ({ createdFrom: new Date(Date.now() - days * 86_400_000).toISOString() }) })),
];

export function Field({ label, half = false, ...props }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <View style={{ gap: 4, flex: half ? 1 : undefined }}>
      <Text style={local.label}>{label}</Text>
      <TextInput style={[local.field, props.multiline && local.multiline]} placeholderTextColor={colors.muted} accessibilityLabel={label}
        autoCorrect={false} {...props} />
    </View>
  );
}

export function Label({ children }) {
  const local = useStyles(makeLocal);
  return <Text style={local.label}>{children}</Text>;
}

export function MultiPick({ label, options, value, onChange, busy, hint }) {
  const local = useStyles(makeLocal);
  const chosen = new Set(value);
  const toggle = (id) => onChange(chosen.has(id) ? value.filter((entry) => entry !== id) : [...value, id]);
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      {hint && <Text style={local.hint}>{hint}</Text>}
      <View style={local.chips}>
        {options.length ? options.map((option) => (
          <Chip key={option.id} label={option.label} active={chosen.has(option.id)} onPress={() => !busy && toggle(option.id)} />
        )) : <Text style={local.hint}>Nothing to choose from yet.</Text>}
      </View>
    </View>
  );
}

export function AddButton({ label, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={onPress} style={local.add}>
      <Plus size={20} color={colors.onTeal} strokeWidth={2.4} />
    </Pressable>
  );
}

export const makeLocal = (colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  body: { flex: 1, gap: 4 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  time: { color: colors.muted, fontSize: 12 },
  detail: { flex: 1, color: colors.muted, fontSize: 13 },
  price: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  page: { padding: 16, gap: 18, paddingBottom: 40 },
  form: { paddingVertical: 12, gap: 14 },
  pair: { flexDirection: 'row', gap: 10 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: 12 },
  field: {
    backgroundColor: colors.canvas, borderWidth: 1.5, borderColor: colors.line, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8, fontSize: 15, color: colors.ink,
  },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  notice: { color: colors.successText, fontSize: 14, paddingHorizontal: 4 },
  none: { color: colors.muted, fontSize: 13, paddingVertical: 12 },
  add: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 64, height: 44, borderRadius: 8, backgroundColor: colors.pill },
});
