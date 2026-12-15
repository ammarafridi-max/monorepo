import React, { useEffect, useState } from 'react';
import { Dimensions, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { X } from 'lucide-react-native';
import { Button, Chip, TextButton } from './ui.js';
import { useStyles, useTheme } from './theme.js';

const maxHeight = Math.round(Dimensions.get('window').height * 0.72);

export const createdOptions = [
  { key: 'any', label: 'Any time', query: {} },
  { key: '24_hours', label: 'Last 24 hours', query: { createdAt: '24_hours' } },
  { key: '7_days', label: 'Last 7 days', query: { createdAt: '7_days' } },
  { key: '30_days', label: 'Last 30 days', query: { createdAt: '30_days' } },
  { key: '90_days', label: 'Last 90 days', query: { createdAt: '90_days' } },
];

const dayOf = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const dateOf = (day) => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
};

export function filterQuery(groups, values) {
  const query = {};
  groups.forEach((group) => {
    const option = group.options.find(({ key }) => key === values[group.key]);
    Object.assign(query, typeof option?.query === 'function' ? option.query() : option?.query);
  });
  if (values.from) query.createdFrom = dateOf(values.from).toISOString();
  if (values.to) {
    const end = dateOf(values.to);
    end.setHours(23, 59, 59, 999);
    query.createdTo = end.toISOString();
  }
  return query;
}

export function filtersActive(groups, values, defaults) {
  return groups.some((group) => values[group.key] !== defaults[group.key]) || Boolean(values.from || values.to);
}

function DateField({ label, value, minimum, maximum, onChange }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const current = value ? dateOf(value) : new Date();
  const pick = (_event, date) => { if (date) onChange(dayOf(date)); };
  return (
    <View style={local.dateField}>
      <Text style={local.dateLabel}>{label}</Text>
      {Platform.OS === 'ios' ? (
        <DateTimePicker value={current} mode="date" display="compact" minimumDate={minimum} maximumDate={maximum}
          onChange={pick} accessibilityLabel={label} />
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value ?? 'any date'}`}
          onPress={() => DateTimePickerAndroid.open({
            value: current, mode: 'date', minimumDate: minimum, maximumDate: maximum,
            onChange: (event, date) => { if (event.type === 'set') pick(event, date); },
          })}
          style={[local.dateButton, value && local.dateButtonSet]}>
          <Text style={[local.dateText, !value && { color: colors.muted }]}>{value ?? 'Any date'}</Text>
        </Pressable>
      )}
      {value && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label}`} hitSlop={8} onPress={() => onChange(null)}>
          <X size={16} color={colors.muted} strokeWidth={2} />
        </Pressable>
      )}
    </View>
  );
}

export default function FilterModal({ visible, groups, values, defaults, dateRange, onApply, onClose }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [draft, setDraft] = useState(values);

  useEffect(() => { if (visible) setDraft(values); }, [visible]);

  const choose = (key, option) => setDraft((current) => ({
    ...current, [key]: option, ...(key === 'created' && option !== 'any' && { from: null, to: null }),
  }));
  const setDay = (edge, day) => setDraft((current) => ({
    ...current, [edge]: day, ...(day && groups.some((group) => group.key === 'created') && { created: 'any' }),
  }));
  const today = new Date();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={local.shade}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={local.card}>
          <View style={local.head}>
            <Text accessibilityRole="header" style={local.title}>Filter</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={onClose}>
              <X size={20} color={colors.muted} strokeWidth={2} />
            </Pressable>
          </View>
          <ScrollView style={{ maxHeight }} contentContainerStyle={{ gap: 16 }}>
            {groups.map((group) => (
              <View key={group.key} style={{ gap: 8 }}>
                <Text style={local.label}>{group.label}</Text>
                <View style={local.chips}>
                  {group.options.map((option) => (
                    <Chip key={option.key} label={option.count === undefined ? option.label : `${option.label} ${option.count}`}
                      active={draft[group.key] === option.key} onPress={() => choose(group.key, option.key)} />
                  ))}
                </View>
              </View>
            ))}
            {dateRange && (
              <View style={{ gap: 8 }}>
                <Text style={local.label}>Created between</Text>
                <DateField label="From" value={draft.from} maximum={draft.to ? dateOf(draft.to) : today}
                  onChange={(day) => setDay('from', day)} />
                <DateField label="To" value={draft.to} minimum={draft.from ? dateOf(draft.from) : undefined} maximum={today}
                  onChange={(day) => setDay('to', day)} />
              </View>
            )}
          </ScrollView>
          <View style={local.actions}>
            <TextButton compact title="Reset" onPress={() => setDraft({ ...defaults, from: null, to: null })} />
            <View style={{ flex: 1 }} />
            <Button compact title="Apply" onPress={() => onApply(draft)} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const makeLocal = (colors) => ({
  shade: { flex: 1, backgroundColor: colors.shade, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  card: { width: '100%', maxWidth: 400, backgroundColor: colors.paper, borderRadius: 22, padding: 18, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dateField: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateLabel: { width: 40, color: colors.ink, fontSize: 14, fontWeight: '600' },
  dateButton: {
    flex: 1, height: 36, borderRadius: 10, borderWidth: 1, borderColor: colors.line, justifyContent: 'center', paddingHorizontal: 12,
  },
  dateButtonSet: { borderColor: colors.teal },
  dateText: { color: colors.ink, fontSize: 14 },
  actions: { flexDirection: 'row', alignItems: 'center' },
});
