import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Linking, Pressable, Text, View } from 'react-native';
import { MessageCircle, Phone } from 'lucide-react-native';
import { activityText } from './labels.js';
import { listTime } from './time.js';
import { Avatar, Chevron, initialsOf, RoundButton } from './ui.js';
import { useStyles, useTheme } from './theme.js';

export function useRecord(load, goBack) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState(null);
  const reload = useCallback(async () => {
    setError(null);
    try {
      setRecord(await load());
    } catch (err) {
      setError(err);
    }
  }, [load]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { goBack(); return true; });
    return () => listener.remove();
  }, [goBack]);
  return { record, setRecord, error, reload };
}

export function callablePhone(phone) {
  const digits = String(phone ?? '').replace(/[^\d+]/g, '');
  return digits.replace(/\D/g, '').length >= 6 ? digits : null;
}

export function DetailHeader({ title, subtitle, goBack, phone, conversationId, openThread, actions = [], avatar = true, children }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const dial = callablePhone(phone);
  return (
    <View style={local.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={goBack} hitSlop={12} style={local.back}>
        <Chevron color={colors.ink} />
      </Pressable>
      {avatar && <Avatar label={initialsOf(title)} size={36} />}
      <View style={{ flex: 1, gap: 1 }}>
        <Text accessibilityRole="header" numberOfLines={1} style={local.title}>{title}</Text>
        {subtitle && <Text numberOfLines={1} style={local.subtitle}>{subtitle}</Text>}
      </View>
      {actions.filter(Boolean).map((action) => <RoundButton key={action.label} {...action} />)}
      {conversationId && <RoundButton icon={MessageCircle} label="Open WhatsApp chat" onPress={() => openThread(conversationId)} />}
      {dial && <RoundButton icon={Phone} label={`Call ${title}`} onPress={() => { void Linking.openURL(`tel:${dial}`).catch(() => {}); }} />}
      {children}
    </View>
  );
}

export function Section({ title, children, aside }) {
  const local = useStyles(makeLocal);
  return (
    <View style={{ gap: 8 }}>
      {title && (
        <View style={local.sectionHead}>
          <Text style={local.sectionTitle}>{title}</Text>
          {aside}
        </View>
      )}
      <View style={local.card}>{children}</View>
    </View>
  );
}

export function InfoRows({ rows }) {
  const local = useStyles(makeLocal);
  const shown = rows.filter(([, value]) => value !== null && value !== undefined && value !== '');
  return shown.map(([label, value], index) => (
    <View key={label} style={[local.info, index > 0 && local.infoDivider]}>
      <Text style={local.infoLabel}>{label}</Text>
      <Text style={local.infoValue} selectable>{value}</Text>
    </View>
  ));
}

export function Notes({ notes }) {
  const local = useStyles(makeLocal);
  if (!notes.length) return <Text style={local.none}>No notes yet.</Text>;
  return notes.map((note, index) => (
    <View key={note.id} style={[local.entry, index > 0 && local.infoDivider]}>
      <Text style={local.noteText} selectable>{note.text}</Text>
      <Text style={local.meta}>{[note.author, listTime(note.createdAt)].filter(Boolean).join(' · ')}</Text>
    </View>
  ));
}

export function Activity({ entries }) {
  const local = useStyles(makeLocal);
  if (!entries.length) return <Text style={local.none}>Nothing yet.</Text>;
  return entries.map((entry, index) => (
    <View key={entry.id} style={[local.entry, index > 0 && local.infoDivider]}>
      <Text style={local.activityText}>{activityText(entry)}</Text>
      <Text style={local.meta}>{[entry.by, listTime(entry.at)].filter(Boolean).join(' · ')}</Text>
    </View>
  ));
}

export function formatDate(value) {
  return value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;
}

const makeLocal = (colors) => ({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: 14, paddingVertical: 8,
    borderBottomWidth: 1, borderColor: colors.line,
  },
  back: { width: 28, height: 44, justifyContent: 'center', marginLeft: -4 },
  title: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 13 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  sectionTitle: { color: colors.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  card: { backgroundColor: colors.paper, borderRadius: 14, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 },
  info: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  infoDivider: { borderTopWidth: 1, borderColor: colors.line },
  infoLabel: { color: colors.muted, fontSize: 13, width: 104 },
  infoValue: { flex: 1, color: colors.ink, fontSize: 14, fontWeight: '500' },
  entry: { paddingVertical: 10, gap: 3 },
  noteText: { color: colors.ink, fontSize: 14, lineHeight: 20 },
  activityText: { color: colors.ink, fontSize: 13 },
  meta: { color: colors.muted, fontSize: 11 },
  none: { color: colors.muted, fontSize: 13, paddingVertical: 12 },
});
