import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Mail, MessageCircle } from 'lucide-react-native';
import { countedPageOf, withQuery } from './api.js';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, formatDate, InfoRows, Section, useRecord } from './Detail.js';
import { listTime } from './time.js';
import { Button, Chip, ErrorNote, Loading, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import { filterQuery } from './FilterModal.js';
import { Choices, money, openLink, personName, phoneText, statusOf, whatsappLink } from './travl.js';
import { SendReservation } from './Tickets.js';

const filterGroups = [
  { key: 'payment', label: 'Payment status', options: [
    { key: 'paid', label: 'Paid', query: { paymentStatus: 'PAID' } },
    { key: 'unpaid', label: 'Unpaid', query: { paymentStatus: 'UNPAID' } },
    { key: 'refunded', label: 'Refunded', query: { paymentStatus: 'REFUNDED' } },
    { key: 'any', label: 'Any', query: {} },
  ] },
  { key: 'created', label: 'Created', options: [
    { key: 'any', label: 'Any time', query: {} },
    { key: '24_hours', label: 'Last 24 hours', query: { createdAt: '24_hours' } },
    { key: '7_days', label: 'Last 7 days', query: { createdAt: '7_days' } },
  ] },
];
const stages = [
  { key: 'todo', label: 'To do', query: { orderStatus: 'PENDING' } },
  { key: 'progress', label: 'In progress', query: { orderStatus: 'PROGRESS' } },
  { key: 'delivered', label: 'Delivered', query: { orderStatus: 'DELIVERED' } },
  { key: 'all', label: 'All', query: {} },
];
const filterDefaults = { payment: 'paid', created: 'any' };
const orderStatuses = ['PENDING', 'PROGRESS', 'DELIVERED'];
const orderWords = { PENDING: 'Pending', PROGRESS: 'In progress', DELIVERED: 'Delivered' };
const paymentWords = { PAID: 'Paid', UNPAID: 'Unpaid', REFUNDED: 'Refunded', PARTIALLY_REFUNDED: 'Part refunded', FAILED: 'Failed' };
const datePattern = /^\d{4}-\d{2}-\d{2}/;

function checkInOf(booking) {
  const date = String(booking.checkIn ?? '');
  if (!datePattern.test(date)) return null;
  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  const checkIn = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((checkIn - today) / 86_400_000);
  if (days === 0) return { text: 'Today', soon: true };
  if (days === 1) return { text: 'Tomorrow', soon: true };
  return { text: checkIn.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) };
}

function guestName(booking) {
  const lead = booking?.guests?.find((guest) => guest.isLead) ?? booking?.guests?.[0];
  return personName(lead) || booking?.email || 'Guest';
}

function hotelText(booking) {
  return [booking?.hotel?.name, booking?.hotel?.city ?? booking?.destination?.cityName].filter(Boolean).join(', ');
}

function stay(booking) {
  if (!booking?.checkIn) return null;
  const nights = booking.nights ? `${booking.nights} night${booking.nights === 1 ? '' : 's'}` : null;
  return [`${booking.checkIn} to ${booking.checkOut ?? ''}`.trim(), nights].filter(Boolean).join(' · ');
}

function HotelRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const others = item.guests?.length > 1 ? `+${item.guests.length - 1}` : null;
  const checkIn = checkInOf(item);
  const paid = item.paymentStatus === 'PAID';
  const orderColor = { PENDING: colors.orangeText, PROGRESS: colors.blueText, DELIVERED: colors.successText }[item.orderStatus];
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.body}>
        <Text numberOfLines={1} style={local.name}>
          {guestName(item)}{others ? <Text style={local.others}> {others}</Text> : null}
        </Text>
        <Text numberOfLines={1} style={local.detail}>{hotelText(item)}</Text>
      </View>
      <View style={local.side}>
        {checkIn ? (
          <View style={local.checkIn}>
            {checkIn.soon && <View style={local.checkInDot} />}
            <Text style={[local.checkInText, checkIn.soon && local.checkInSoon]}>{checkIn.text}</Text>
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

export default function HotelBookings({ api, openRecord }) {
  const [stage, setStage] = useState('todo');
  const [values, setValues] = useState(filterDefaults);
  const [search, setSearch] = useState('');
  const [todo, setTodo] = useState(null);
  const term = useDebounced(search.trim());
  const stageQuery = stages.find((entry) => entry.key === stage).query;
  const load = useCallback(async (page) => countedPageOf(await api(withQuery('/hotel-bookings', {
    page, limit: 30, search: term, ...filterQuery(filterGroups, values), ...stageQuery,
  }))), [api, values, term, stageQuery]);
  const list = usePagedList(load);

  useEffect(() => {
    if (list.refreshing) return undefined;
    let active = true;
    api(withQuery('/hotel-bookings', { page: 1, limit: 1, paymentStatus: 'PAID', orderStatus: 'PENDING' }))
      .then((result) => { if (active) setTodo(countedPageOf(result).total); })
      .catch(() => {});
    return () => { active = false; };
  }, [api, list.refreshing]);

  return (
    <ListScreen
      inset={20} title="Hotels" subtitle={todo === null ? '' : `${todo} to do`} carded list={list} filterGroups={filterGroups}
      filterValues={values} filterDefaults={filterDefaults} setFilterValues={setValues}
      chips={stages.map((entry) => (
        <Chip key={entry.key} active={stage === entry.key} onPress={() => setStage(entry.key)}
          label={entry.key === 'todo' && todo !== null ? `${entry.label} · ${todo}` : entry.label} />
      ))}
      search={search} setSearch={setSearch} searchLabel="Search by guest, email, hotel or city"
      emptyText={term ? 'No matching reservations.' : 'No reservations here.'}
      renderItem={({ item }) => <HotelRow item={item} onPress={() => openRecord({ type: 'hotelBooking', id: item.id })} />}
    />
  );
}

function reservationText({ booking, user, brand }) {
  const lead = booking.guests?.find((guest) => guest.isLead) ?? booking.guests?.[0];
  const agent = user?.name?.split(/\s+/)[0] ?? '';
  return {
    subject: `Your hotel reservation from ${brand}`,
    body: [
      `Hi ${lead?.firstName || 'there'},`,
      '',
      'Your hotel reservation is attached. Here are the details:',
      '',
      `Hotel: ${booking.hotel?.name || '-'}`,
      `Check in: ${booking.checkIn || '-'}`,
      `Check out: ${booking.checkOut || '-'}`,
      '',
      'Keep this for your visa file, or print it and attach it to your application.',
      '',
      'If anything looks wrong, just reply to this email and we will fix it.',
      '',
      'Regards,',
      agent || brand,
      brand,
    ].join('\n'),
  };
}

export function HotelBookingDetail({ api, id, goBack, user, brand }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const path = `/hotel-bookings/${encodeURIComponent(id)}`;
  const load = useCallback(async () => (await api(path)).data, [api, path]);
  const { record: booking, setRecord, error, reload } = useRecord(load, goBack);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [sending, setSending] = useState(false);

  async function changeStatus(orderStatus) {
    setBusy(true);
    setActionError(null);
    try {
      const result = await api(`${path}/order-status`, { method: 'PATCH', body: { orderStatus } });
      setRecord((current) => ({ ...current, ...result.data }));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const name = booking ? guestName(booking) : 'Reservation';
  const phone = phoneText(booking?.phoneNumber);
  const paid = booking?.paymentStatus === 'PAID';
  const occupancy = booking?.occupancy;
  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <DetailHeader avatar={false} title={name} subtitle={hotelText(booking)} goBack={goBack} phone={phone}
        actions={[
          booking?.email && { icon: Mail, label: `Email ${name}`, onPress: () => openLink(`mailto:${booking.email}`) },
          whatsappLink(booking?.phoneNumber) && { icon: MessageCircle, label: `WhatsApp ${name}`, onPress: () => openLink(whatsappLink(booking.phoneNumber)) },
        ]} />
      {error ? <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : reload} /></View>
        : !booking ? <Loading /> : (
          <ScrollView contentContainerStyle={local.page} keyboardShouldPersistTaps="handled">
            {paid && (
              <Section title="Order status">
                <View style={{ paddingVertical: 12 }}>
                  <Choices options={orderStatuses} value={booking.orderStatus} busy={busy} onChange={changeStatus} />
                </View>
              </Section>
            )}
            <ErrorNote error={actionError} />
            {paid && (
              <Section title="Reservation">
                {sending ? (
                  <SendReservation api={api} path={`${path}/send-reservation`} preset={reservationText({ booking, user, brand })}
                    onCancel={() => setSending(false)}
                    onSent={(updated) => { setSending(false); setRecord((current) => ({ ...current, ...updated })); }} />
                ) : (
                  <View style={local.form}>
                    <Text style={local.value}>
                      {booking.documentSentAt ? `Sent ${formatDate(booking.documentSentAt)}` : 'Not sent yet'}
                    </Text>
                    <View style={local.buttons}>
                      <Button compact title={booking.documentSentAt ? 'Send again' : 'Send reservation'} disabled={busy}
                        onPress={() => setSending(true)} />
                      {booking.documentUrl && (
                        <Button compact secondary title="Open PDF" disabled={busy} onPress={() => openLink(booking.documentUrl)} />
                      )}
                    </View>
                  </View>
                )}
              </Section>
            )}
            <Section title="Stay">
              <InfoRows rows={[
                ['Hotel', booking.hotel?.name],
                ['Address', booking.hotel?.address],
                ['City', [booking.hotel?.city ?? booking.destination?.cityName, booking.hotel?.country ?? booking.destination?.countryCode].filter(Boolean).join(', ')],
                ['Stars', booking.hotel?.stars ? `${booking.hotel.stars} star` : null],
                ['Dates', stay(booking)],
                ['Rooms', occupancy?.rooms ? String(occupancy.rooms) : null],
                ['Adults', occupancy?.adults ? String(occupancy.adults) : null],
                ['Children', occupancy?.children?.length ? `${occupancy.children.length} (ages ${occupancy.children.join(', ')})` : null],
              ]} />
            </Section>
            <Section title="Guests">
              <InfoRows rows={(booking.guests ?? []).map((guest, index) => [
                guest.isLead || (index === 0 && !booking.guests.some((g) => g.isLead)) ? 'Lead' : `Guest ${index + 1}`,
                [guest.title, guest.firstName, guest.lastName].filter(Boolean).join(' '),
              ])} />
            </Section>
            <Section title="Contact">
              <InfoRows rows={[['Email', booking.email], ['Phone', phone], ['Message', booking.message]]} />
            </Section>
            <Section title="Payment">
              <InfoRows rows={[
                ['Status', statusOf(booking.paymentStatus).label],
                ['Amount', money(booking.amountPaid) ?? money({ amount: booking.totalAmount, currency: booking.currency })],
                ['Method', booking.paymentMethod],
                ['Paid', formatDate(booking.paidAt)],
                ['Reference', booking.sessionId],
              ]} />
            </Section>
          </ScrollView>
        )}
    </KeyboardAvoidingView>
  );
}

const makeLocal = (colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  body: { flex: 1, gap: 3 },
  others: { color: colors.muted, fontWeight: '600' },
  side: { alignItems: 'flex-end', gap: 3, flexShrink: 0 },
  checkIn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkInDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.alert },
  checkInText: { color: colors.muted, fontSize: 13 },
  checkInSoon: { color: colors.amberText, fontWeight: '700' },
  statusLine: { fontSize: 12 },
  paid: { color: colors.muted, fontSize: 12 },
  unpaid: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  order: { fontSize: 12, fontWeight: '700' },
  name: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  time: { color: colors.muted, fontSize: 12 },
  detail: { flex: 1, color: colors.muted, fontSize: 13 },
  page: { padding: 16, gap: 18, paddingBottom: 40 },
  form: { paddingVertical: 12, gap: 10 },
  value: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: 10 },
});
