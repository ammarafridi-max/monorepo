import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { FileText } from 'lucide-react-native';
import { withQuery } from './api.js';
import ListScreen, { useDebounced } from './ListScreen.js';
import { listTime } from './time.js';
import { Button, Chip, ErrorNote, TextButton } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import { createdOptions, filterQuery } from './FilterModal.js';
import { leadName, pageOf, statusOf } from './travl.js';

const filterGroups = [
  { key: 'payment', label: 'Payment status', options: [
    { key: 'paid', label: 'Paid', query: { paymentStatus: 'PAID' } },
    { key: 'unpaid', label: 'Unpaid', query: { paymentStatus: 'UNPAID' } },
    { key: 'refunded', label: 'Refunded', query: { paymentStatus: 'REFUNDED' } },
    { key: 'any', label: 'Any', query: {} },
  ] },
  { key: 'delivery', label: 'Delivery date', options: [
    { key: 'any', label: 'Any', query: {} },
    { key: 'today', label: 'Today', query: { deliveryDate: 'today' } },
    { key: 'tomorrow', label: 'Tomorrow', query: () => {
      const tomorrow = new Date(Date.now() + 86_400_000);
      return { deliveryDate: `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}` };
    } },
  ] },
  { key: 'type', label: 'Trip type', options: [
    { key: 'any', label: 'Any', query: {} },
    { key: 'oneway', label: 'One way', query: { type: 'One Way' } },
    { key: 'return', label: 'Return', query: { type: 'Return' } },
  ] },
  { key: 'validity', label: 'Validity', options: [
    { key: 'any', label: 'Any', query: {} },
    ...['2 Days', '7 Days', '14 Days'].map((value) => ({ key: value, label: value.toLowerCase(), query: { ticketValidity: value } })),
  ] },
  { key: 'created', label: 'Created', options: createdOptions },
];
const stages = [
  { key: 'todo', label: 'To do', query: { orderStatus: 'PENDING', due: 'now' } },
  { key: 'scheduled', label: 'Scheduled', query: { orderStatus: 'PENDING', due: 'later' } },
  { key: 'progress', label: 'In progress', query: { orderStatus: 'PROGRESS' } },
  { key: 'delivered', label: 'Delivered', query: { orderStatus: 'DELIVERED' } },
  { key: 'all', label: 'All', query: {} },
];
const filterDefaults = { payment: 'paid', delivery: 'any', type: 'any', validity: 'any', created: 'any', from: null, to: null };
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function route(ticket) {
  return [ticket.from, ticket.to].filter(Boolean).join(' to ');
}

function dueOf(ticket) {
  if (ticket.orderStatus === 'DELIVERED') return null;
  if (ticket.ticketDelivery?.immediate) return { text: 'Immediate', urgent: true };
  const date = ticket.ticketDelivery?.deliveryDate;
  if (!datePattern.test(date ?? '')) return null;
  const [year, month, day] = date.split('-').map(Number);
  const due = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((due - today) / 86_400_000);
  if (days === 0) return { text: 'Today', urgent: true };
  if (days === 1) return { text: 'Tomorrow' };
  if (days === -1) return { text: 'Yesterday', late: true };
  return { text: due.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }), late: days < 0 };
}

const orderWords = { PENDING: 'Pending', PROGRESS: 'In progress', DELIVERED: 'Delivered' };
const paymentWords = { PAID: 'Paid', UNPAID: 'Unpaid', REFUNDED: 'Refunded', PARTIALLY_REFUNDED: 'Part refunded', FAILED: 'Failed' };

function TicketRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const name = leadName(item);
  const others = item.passengers?.length > 1 ? `+${item.passengers.length - 1}` : null;
  const due = dueOf(item);
  const paid = item.paymentStatus === 'PAID';
  const orderColor = { PENDING: colors.orangeText, PROGRESS: colors.blueText, DELIVERED: colors.successText }[item.orderStatus];
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.body}>
        <Text numberOfLines={1} style={local.name}>
          {name}{others ? <Text style={local.others}> {others}</Text> : null}
        </Text>
        <Text numberOfLines={1} style={local.detail}>{[route(item), item.type].filter(Boolean).join(' · ')}</Text>
      </View>
      <View style={local.side}>
        {due ? (
          <View style={local.due}>
            {due.urgent && <View style={local.dueDot} />}
            <Text style={[local.dueText, due.urgent && local.dueUrgent, due.late && local.dueLate]}>{due.text}</Text>
          </View>
        ) : <Text style={local.time}>{listTime(item.paidAt ?? item.createdAt)}</Text>}
        <Text style={local.statusLine} numberOfLines={1}>
          <Text style={paid ? local.paid : local.unpaid}>{paymentWords[item.paymentStatus] ?? statusOf(item.paymentStatus).label}</Text>
          {paid && orderWords[item.orderStatus] ? (
            <>
              <Text style={local.paid}> · </Text>
              <Text style={[local.order, { color: orderColor }]}>{orderWords[item.orderStatus]}</Text>
            </>
          ) : null}
        </Text>
      </View>
    </Pressable>
  );
}

export default function Tickets({ api, openRecord }) {
  const [stage, setStage] = useState('todo');
  const [values, setValues] = useState(filterDefaults);
  const [search, setSearch] = useState('');
  const [counts, setCounts] = useState(null);
  const term = useDebounced(search.trim());
  const stageQuery = stages.find((entry) => entry.key === stage).query;
  const load = useCallback(async (page) => pageOf(await api(withQuery('/tickets', {
    page, limit: 30, search: term, ...filterQuery(filterGroups, values), ...stageQuery,
  }))), [api, values, term, stageQuery]);
  const list = usePagedList(load);

  useEffect(() => {
    if (list.refreshing) return undefined;
    let active = true;
    const count = async (query) => pageOf(await api(withQuery('/tickets', { page: 1, limit: 1, paymentStatus: 'PAID', orderStatus: 'PENDING', ...query }))).total;
    Promise.all([count({ due: 'now' }), count({ deliveryDate: 'today' })])
      .then(([todo, today]) => { if (active) setCounts({ todo, today }); })
      .catch(() => {});
    return () => { active = false; };
  }, [api, list.refreshing]);

  const subtitle = counts ? [`${counts.todo} to do`, counts.today ? `${counts.today} due today` : null].filter(Boolean).join(', ') : '';
  return (
    <ListScreen
      inset={20} title="Tickets" subtitle={subtitle} carded list={list} filterGroups={filterGroups} filterValues={values}
      filterDefaults={filterDefaults} setFilterValues={setValues} dateRange
      chips={stages.map((entry) => (
        <Chip key={entry.key} active={stage === entry.key} onPress={() => setStage(entry.key)}
          label={entry.key === 'todo' && counts ? `${entry.label} · ${counts.todo}` : entry.label} />
      ))}
      search={search} setSearch={setSearch} searchLabel="Search by name, email, phone or route"
      emptyText={term ? 'No matching tickets.' : 'No tickets here.'}
      renderItem={({ item }) => <TicketRow item={item} onPress={() => openRecord({ type: 'ticket', id: item.id })} />}
    />
  );
}

export async function pickPdf() {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
  const asset = result.canceled ? null : result.assets?.[0];
  if (!asset) return {};
  if (asset.size > 10 * 1024 * 1024) return { error: 'The PDF can be up to 10 MB.' };
  return { file: { uri: asset.uri, name: asset.name ?? 'reservation.pdf', type: 'application/pdf' } };
}

export function SendReservation({ api, path, preset, initialFile = null, onSent, onCancel }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [subject, setSubject] = useState(preset.subject);
  const [body, setBody] = useState(preset.body);
  const [file, setFile] = useState(initialFile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function pick() {
    const picked = await pickPdf();
    if (picked.error) setError(picked.error);
    else if (picked.file) {
      setError(null);
      setFile(picked.file);
    }
  }

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('subject', subject.trim());
      form.append('body', body.trim());
      form.append('file', file);
      const result = await api(path, { method: 'POST', body: form });
      onSent(result.data);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <View style={local.form}>
      <Pressable accessibilityRole="button" onPress={pick} disabled={busy} style={local.file}>
        <FileText size={18} color={colors.tealText} strokeWidth={2} />
        <Text numberOfLines={1} style={local.fileText}>{file ? file.name : 'Choose the reservation PDF'}</Text>
      </Pressable>
      <TextInput style={local.field} value={subject} onChangeText={setSubject} maxLength={200}
        accessibilityLabel="Email subject" placeholder="Subject" placeholderTextColor={colors.muted} editable={!busy} />
      <TextInput style={[local.field, local.message]} value={body} onChangeText={setBody} multiline maxLength={5000}
        accessibilityLabel="Email message" placeholder="Message" placeholderTextColor={colors.muted} editable={!busy} />
      <ErrorNote error={error} />
      <View style={local.actions}>
        <View style={{ flex: 1 }} />
        <TextButton compact title="Cancel" onPress={onCancel} disabled={busy} />
        <Button compact title="Send" busy={busy} disabled={!file || !subject.trim() || !body.trim()} onPress={send} />
      </View>
    </View>
  );
}

const makeLocal = (colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  body: { flex: 1, gap: 3 },
  others: { color: colors.muted, fontWeight: '600' },
  side: { alignItems: 'flex-end', gap: 3, flexShrink: 0 },
  due: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dueDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.alert },
  dueText: { color: colors.muted, fontSize: 13 },
  dueUrgent: { color: colors.amberText, fontWeight: '700' },
  dueLate: { color: colors.danger, fontWeight: '700' },
  statusLine: { fontSize: 12 },
  paid: { color: colors.muted, fontSize: 12 },
  unpaid: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  order: { fontSize: 12, fontWeight: '700' },
  name: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  time: { color: colors.muted, fontSize: 12 },
  detail: { flex: 1, color: colors.muted, fontSize: 13 },
  form: { paddingVertical: 12, gap: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  field: {
    backgroundColor: colors.canvas, borderWidth: 1.5, borderColor: colors.line, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8, fontSize: 14, color: colors.ink,
  },
  message: { minHeight: 140, maxHeight: 240, textAlignVertical: 'top' },
  file: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12,
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line,
  },
  fileText: { flex: 1, color: colors.tealText, fontSize: 14, fontWeight: '600' },
});
