import React, { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Mail, MessageCircle } from 'lucide-react-native';
import { countedPageOf, withQuery } from './api.js';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, formatDate, InfoRows, Section, useRecord } from './Detail.js';
import { listTime } from './time.js';
import { Button, ErrorNote, Loading, Pill, useUiStyles } from './ui.js';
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
  { key: 'order', label: 'Order status', options: [
    { key: 'any', label: 'Any', query: {} },
    { key: 'pending', label: 'To do', query: { orderStatus: 'PENDING' } },
    { key: 'progress', label: 'In progress', query: { orderStatus: 'PROGRESS' } },
    { key: 'delivered', label: 'Delivered', query: { orderStatus: 'DELIVERED' } },
  ] },
  { key: 'created', label: 'Created', options: [
    { key: 'any', label: 'Any time', query: {} },
    { key: '24_hours', label: 'Last 24 hours', query: { createdAt: '24_hours' } },
    { key: '7_days', label: 'Last 7 days', query: { createdAt: '7_days' } },
  ] },
];
const filterDefaults = { payment: 'paid', order: 'any', created: 'any' };
const orderStatuses = ['PENDING', 'PROGRESS', 'DELIVERED'];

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
  const payment = statusOf(item.paymentStatus);
  const order = item.orderStatus && statusOf(item.orderStatus);
  const others = item.guests?.length > 1 ? `+${item.guests.length - 1}` : null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.body}>
        <View style={local.top}>
          <Text numberOfLines={1} style={local.name}>{[guestName(item), others].filter(Boolean).join(' ')}</Text>
          <Text style={local.time}>{listTime(item.paidAt ?? item.createdAt)}</Text>
        </View>
        <View style={local.bottom}>
          <Text numberOfLines={1} style={local.detail}>{[hotelText(item), item.checkIn].filter(Boolean).join(' · ')}</Text>
          <Pill label={payment.label} tone={payment.tone} />
          {order && <Pill label={order.label} tone={order.tone} />}
        </View>
      </View>
    </Pressable>
  );
}

export default function HotelBookings({ api, openRecord }) {
  const [values, setValues] = useState(filterDefaults);
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const load = useCallback(async (page) => countedPageOf(await api(withQuery('/hotel-bookings', {
    page, limit: 30, search: term, ...filterQuery(filterGroups, values),
  }))), [api, values, term]);
  const list = usePagedList(load);
  return (
    <ListScreen
      inset={20} title="Hotels" list={list} filterGroups={filterGroups} filterValues={values} filterDefaults={filterDefaults} setFilterValues={setValues}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  body: { flex: 1, gap: 4 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  time: { color: colors.muted, fontSize: 12 },
  detail: { flex: 1, color: colors.muted, fontSize: 13 },
  page: { padding: 16, gap: 18, paddingBottom: 40 },
  form: { paddingVertical: 12, gap: 10 },
  value: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: 10 },
});
