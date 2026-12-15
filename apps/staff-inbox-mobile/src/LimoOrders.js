import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Mail, MessageCircle } from 'lucide-react-native';
import { withQuery } from './api.js';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, formatDate, InfoRows, Section, useRecord } from './Detail.js';
import { dayString } from './Calendar.js';
import { listTime } from './time.js';
import { Button, ErrorNote, Loading, Pill, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import { filterQuery } from './FilterModal.js';
import { Choices, openLink, pageOf, phoneText, whatsappLink } from './travl.js';
import { amount, confirmAction, hasRole, makeLocal, recentOptions, vehicleName } from './limo.js';

const statuses = {
  pending: ['Pending', 'amber'], confirmed: ['Confirmed', 'teal'], assigned: ['Assigned', 'teal'],
  'in-progress': ['In progress', 'teal'], completed: ['Completed', 'success'], cancelled: ['Cancelled', 'danger'],
};
const payments = {
  paid: ['Paid', 'success'], unpaid: ['Unpaid', 'muted'], pending: ['Payment pending', 'amber'], failed: ['Failed', 'danger'], refunded: ['Refunded', 'muted'],
};
const label = (map, value) => map[value]?.[0] ?? value ?? '';

const daysFromToday = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dayString(date);
};

const filterGroups = [
  { key: 'status', label: 'Order status', options: [
    { key: 'any', label: 'Any', query: {} },
    ...Object.entries(statuses).map(([key, [name]]) => ({ key, label: name, query: { status: key } })),
  ] },
  { key: 'payment', label: 'Payment status', options: [
    { key: 'any', label: 'Any', query: {} },
    ...Object.entries(payments).map(([key, [name]]) => ({ key, label: name, query: { paymentStatus: key } })),
  ] },
  { key: 'pickup', label: 'Pickup date', options: [
    { key: 'any', label: 'Any', query: {} },
    { key: 'today', label: 'Today', query: () => ({ pickupFrom: daysFromToday(0), pickupTo: daysFromToday(0) }) },
    { key: 'tomorrow', label: 'Tomorrow', query: () => ({ pickupFrom: daysFromToday(1), pickupTo: daysFromToday(1) }) },
    { key: 'week', label: 'Next 7 days', query: () => ({ pickupFrom: daysFromToday(0), pickupTo: daysFromToday(7) }) },
    { key: 'upcoming', label: 'Upcoming', query: () => ({ pickupFrom: daysFromToday(0) }) },
    { key: 'past', label: 'Past', query: () => ({ pickupTo: daysFromToday(-1) }) },
  ] },
  { key: 'created', label: 'Created', options: recentOptions },
];
const filterDefaults = { status: 'any', payment: 'any', pickup: 'any', created: 'any', from: null, to: null };

function customerOf(booking) {
  const details = booking?.bookingDetails ?? {};
  return [details.firstName, details.lastName].filter(Boolean).join(' ') || details.email || 'Customer';
}

function phoneOf(booking) {
  const phone = booking?.bookingDetails?.phoneNumber;
  return phone?.number ? { code: phone.code, digits: String(phone.number) } : null;
}

function place(stop) {
  return [stop?.name, stop?.address && stop.address !== stop.name ? stop.address : null].filter(Boolean).join(', ');
}

function OrderRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [text, tone] = statuses[item.status] ?? [item.status, 'muted'];
  const [paid, paidTone] = payments[item.payment?.status] ?? [item.payment?.status, 'muted'];
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.body}>
        <View style={local.top}>
          <Text numberOfLines={1} style={local.name}>{customerOf(item)}</Text>
          <Text style={local.time}>{listTime(item.createdAt)}</Text>
        </View>
        <View style={local.bottom}>
          <Text numberOfLines={1} style={local.detail}>
            {[item.bookingRef, [item.pickupDate, item.pickupTime].filter(Boolean).join(' '), item.vehicle?.brand && vehicleName(item.vehicle)]
              .filter(Boolean).join(' · ')}
          </Text>
          {paid ? <Pill label={paid} tone={paidTone} /> : null}
          <Pill label={text} tone={tone} />
        </View>
      </View>
    </Pressable>
  );
}

export default function LimoOrders({ api, openRecord }) {
  const [values, setValues] = useState(filterDefaults);
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const load = useCallback(async (page) => pageOf(await api(withQuery('/bookings', {
    page, limit: 30, search: term, ...filterQuery(filterGroups, values),
  })), '_id'), [api, values, term]);
  const list = usePagedList(load);
  return (
    <ListScreen
      inset={20} title="Orders" list={list} filterGroups={filterGroups} filterValues={values} filterDefaults={filterDefaults} setFilterValues={setValues} dateRange
      search={search} setSearch={setSearch} searchLabel="Search by name, email, phone or reference"
      emptyText={term ? 'No matching orders.' : 'No orders here.'}
      renderItem={({ item }) => <OrderRow item={item} onPress={() => openRecord({ type: 'limoOrder', id: item.id })} />}
    />
  );
}

export function LimoOrderDetail({ api, id, goBack, organization }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const load = useCallback(async () => (await api(`/bookings/${encodeURIComponent(id)}`)).data, [api, id]);
  const { record: booking, setRecord, error, reload } = useRecord(load, goBack);
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);

  async function setStatus(status) {
    setBusy('status');
    setActionError(null);
    setNotice(null);
    try {
      const result = await api(`/bookings/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } });
      setRecord((current) => ({ ...current, status: result.data.status, payment: result.data.payment }));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(null);
    }
  }

  async function refund() {
    setBusy('refund');
    setActionError(null);
    setNotice(null);
    try {
      await api(`/bookings/${encodeURIComponent(booking.payment.transactionId)}/refund`, { method: 'POST' });
      setNotice('Refunded. The order is now cancelled.');
      await reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(null);
    }
  }

  const name = booking ? customerOf(booking) : 'Order';
  const phone = phoneOf(booking);
  const details = booking?.bookingDetails ?? {};
  const payment = booking?.payment ?? {};
  const summary = booking?.orderSummary ?? {};
  const currency = summary.currency ?? payment.currency ?? '';
  const priced = (value) => (amount(value) && Number(value) > 0 ? `${currency} ${amount(value)}`.trim() : null);
  const refundable = hasRole(organization, 'admin') && payment.status === 'paid' && payment.transactionId;
  return (
    <View style={styles.page}>
      <DetailHeader avatar={false} title={name} subtitle={booking?.bookingRef} goBack={goBack} phone={phoneText(phone)}
        actions={[
          details.email && { icon: Mail, label: `Email ${name}`, onPress: () => openLink(`mailto:${details.email}`) },
          whatsappLink(phone) && { icon: MessageCircle, label: `WhatsApp ${name}`, onPress: () => openLink(whatsappLink(phone)) },
        ]} />
      {error ? <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : reload} /></View>
        : !booking ? <Loading /> : (
          <ScrollView contentContainerStyle={local.page}>
            <Section title="Order status">
              <View style={{ paddingVertical: 12 }}>
                <Choices options={Object.keys(statuses)} value={booking.status} busy={Boolean(busy)}
                  labelOf={(value) => label(statuses, value)} onChange={setStatus} />
              </View>
            </Section>
            <ErrorNote error={actionError} />
            {notice && <Text style={local.notice}>{notice}</Text>}
            <Section title="Payment">
              <InfoRows rows={[
                ['Status', label(payments, payment.status)],
                ['Amount', priced(payment.amount)],
                ['Method', payment.method],
                ['Transaction', payment.transactionId],
              ]} />
              {refundable && (
                <View style={{ paddingBottom: 12, alignItems: 'flex-start' }}>
                  <Button compact secondary title="Refund" busy={busy === 'refund'} disabled={Boolean(busy)}
                    onPress={() => confirmAction({
                      title: 'Refund this order?',
                      message: `${priced(payment.amount) ?? 'The full payment'} goes back to the customer's card and the order is cancelled. This cannot be undone.`,
                      action: 'Refund', onConfirm: refund,
                    })} />
                </View>
              )}
            </Section>
            <Section title="Trip">
              <InfoRows rows={[
                ['Type', booking.tripType === 'hourly' ? `Hourly, ${booking.hoursBooked ?? '?'} h` : 'Point to point'],
                ['Pickup', place(booking.pickup)],
                ['Pickup zone', booking.pickup?.zone?.name],
                ['Drop-off', booking.tripType === 'hourly' ? null : place(booking.dropoff)],
                ['Drop-off zone', booking.tripType === 'hourly' ? null : booking.dropoff?.zone?.name],
                ['When', [booking.pickupDate, booking.pickupTime].filter(Boolean).join(' at ')],
                ['Vehicle', booking.vehicle?.brand && [vehicleName(booking.vehicle), booking.vehicle.class].filter(Boolean).join(' · ')],
                ['Flight', details.flightNumber],
                ['Arrival', details.arrivalTime],
                ['Message', details.message],
              ]} />
            </Section>
            <Section title="Price">
              <InfoRows rows={[
                ['Base fare', priced(summary.baseFare)],
                ['Distance', priced(summary.distanceCharge)],
                ['Hourly', priced(summary.hourlyCharge)],
                ['Add-ons', priced(summary.addOns)],
                ['Taxes', priced(summary.taxes)],
                ['Total', priced(summary.total)],
              ]} />
            </Section>
            <Section title="Customer">
              <InfoRows rows={[
                ['Name', customerOf(booking)],
                ['Email', details.email],
                ['Phone', phoneText(phone)],
              ]} />
            </Section>
            <Section title="Record">
              <InfoRows rows={[
                ['Reference', booking.bookingRef],
                ['Created', formatDate(booking.createdAt)],
                ['Handled by', booking.handledBy?.name],
              ]} />
            </Section>
          </ScrollView>
        )}
    </View>
  );
}
