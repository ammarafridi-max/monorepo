import React from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { humanize } from './labels.js';
import { useStyles } from './theme.js';

export function pageOf(result, idKey = 'sessionId') {
  const items = (result?.data ?? []).map((item) => ({ ...item, id: String(item[idKey] ?? item._id) }));
  const pagination = result?.pagination ?? {};
  return {
    items,
    total: pagination.total ?? items.length,
    nextPage: pagination.hasNextPage ? (pagination.page ?? 1) + 1 : null,
  };
}

export function personName(person) {
  return [person?.firstName, person?.lastName].filter(Boolean).join(' ').trim();
}

export function leadName(record, fallback = 'Customer') {
  return personName(record?.passengers?.[0]) || record?.email || fallback;
}

export function phoneText(phone) {
  if (!phone?.digits) return null;
  const code = String(phone.code ?? '').replace(/[^\d]/g, '');
  return `${code ? `+${code} ` : ''}${phone.digits}`;
}

export function money(value) {
  if (!value || value.amount === undefined || value.amount === null) return null;
  const amount = Number(value.amount);
  if (!Number.isFinite(amount)) return null;
  return `${value.currency ?? ''} ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`.trim();
}

export function openLink(url) {
  if (url) void Linking.openURL(url).catch(() => {});
}

export function whatsappLink(phone) {
  const digits = `${phone?.code ?? ''}${phone?.digits ?? ''}`.replace(/\D/g, '');
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

const tones = {
  PAID: 'success', UNPAID: 'muted', PENDING: 'amber', FAILED: 'danger', REFUNDED: 'muted', PARTIALLY_REFUNDED: 'amber',
  DELIVERED: 'success', PROGRESS: 'teal', ISSUED: 'success', NOT_ISSUED: 'muted', GENERATED: 'success', GENERATING: 'amber', DRAFT: 'muted',
};

export function statusOf(value) {
  return { label: humanize(value), tone: tones[value] ?? 'muted' };
}

export function Choices({ options, value, busy, onChange, labelOf = humanize }) {
  const local = useStyles(makeLocal);
  return (
    <View style={local.choices} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable key={option} accessibilityRole="radio" accessibilityState={{ selected, disabled: busy }}
            disabled={busy || selected} onPress={() => onChange(option)}
            style={[local.choice, selected && local.choiceSelected, busy && !selected && { opacity: 0.5 }]}>
            <Text style={[local.choiceText, selected && local.choiceTextSelected]}>{labelOf(option)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeLocal = (colors) => ({
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    borderRadius: 16, paddingHorizontal: 12, height: 30, justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.canvas,
  },
  choiceSelected: { backgroundColor: colors.teal, borderColor: colors.teal },
  choiceText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  choiceTextSelected: { color: colors.onTeal, fontWeight: '700' },
});
