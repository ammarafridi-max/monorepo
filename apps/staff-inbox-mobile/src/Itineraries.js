import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Mail, MessageCircle } from 'lucide-react-native';
import { withQuery } from './api.js';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, formatDate, InfoRows, Section, useRecord } from './Detail.js';
import { humanize } from './labels.js';
import { listTime } from './time.js';
import { Button, ErrorNote, Loading, Pill, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import { createdOptions, filterQuery } from './FilterModal.js';
import { money, openLink, pageOf, phoneText, statusOf, whatsappLink } from './travl.js';

const filterGroups = [
  { key: 'payment', label: 'Payment status', options: [
    { key: 'any', label: 'Any', query: {} },
    ...['PAID', 'UNPAID', 'REFUNDED'].map((value) => ({ key: value, label: statusOf(value).label, query: { paymentStatus: value } })),
  ] },
  { key: 'status', label: 'Itinerary status', options: [
    { key: 'any', label: 'Any', query: {} },
    ...['GENERATED', 'GENERATING', 'DRAFT', 'FAILED'].map((value) => ({ key: value, label: statusOf(value).label, query: { status: value } })),
  ] },
  { key: 'created', label: 'Created', options: createdOptions },
];
const filterDefaults = { payment: 'any', status: 'any', created: 'any', from: null, to: null };

function travellerOf(order) {
  const traveller = order?.input?.traveller;
  return traveller?.fullName || traveller?.firstName || traveller?.email || 'Traveller';
}

function ItineraryRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const name = travellerOf(item);
  const status = statusOf(item.paymentStatus === 'PAID' ? item.status : item.paymentStatus);
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.body}>
        <View style={local.top}>
          <Text numberOfLines={1} style={local.name}>{name}</Text>
          <Text style={local.time}>{listTime(item.createdAt)}</Text>
        </View>
        <View style={local.bottom}>
          <Text numberOfLines={1} style={local.detail}>
            {[item.input?.visaCountry && `${item.input.visaCountry} visa`, item.input?.startDate].filter(Boolean).join(' · ')}
          </Text>
          <Pill label={status.label} tone={status.tone} />
        </View>
      </View>
    </Pressable>
  );
}

export default function Itineraries({ api, openRecord }) {
  const [values, setValues] = useState(filterDefaults);
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const load = useCallback(async (page) => pageOf(await api(withQuery('/itineraries', {
    page, limit: 30, search: term, ...filterQuery(filterGroups, values),
  }))), [api, values, term]);
  const list = usePagedList(load);
  return (
    <ListScreen
      inset={20} title="Itineraries" list={list} filterGroups={filterGroups} filterValues={values} filterDefaults={filterDefaults} setFilterValues={setValues} dateRange
      search={search} setSearch={setSearch} searchLabel="Search by traveller, email or country"
      emptyText={term ? 'No matching itineraries.' : 'No itineraries here.'}
      renderItem={({ item }) => <ItineraryRow item={item} onPress={() => openRecord({ type: 'itinerary', id: item.id })} />}
    />
  );
}

export function ItineraryDetail({ api, id, goBack }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const load = useCallback(async () => (await api(`/itineraries/${encodeURIComponent(id)}/detail`)).data, [api, id]);
  const { record: order, error, reload } = useRecord(load, goBack);
  const input = order?.input ?? {};
  const traveller = input.traveller ?? {};
  const name = order ? travellerOf(order) : 'Itinerary';
  const phone = phoneText(traveller.phone);
  const days = order?.itineraryData?.days ?? [];
  return (
    <View style={styles.page}>
      <DetailHeader avatar={false} title={name} subtitle={input.visaCountry && `${input.visaCountry} visa`} goBack={goBack} phone={phone}
        actions={[
          traveller.email && { icon: Mail, label: `Email ${name}`, onPress: () => openLink(`mailto:${traveller.email}`) },
          whatsappLink(traveller.phone) && { icon: MessageCircle, label: `WhatsApp ${name}`, onPress: () => openLink(whatsappLink(traveller.phone)) },
        ]} />
      {error ? <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : reload} /></View>
        : !order ? <Loading /> : (
          <ScrollView contentContainerStyle={local.page}>
            <Section title="Order">
              <InfoRows rows={[
                ['Payment', statusOf(order.paymentStatus).label],
                ['Itinerary', statusOf(order.status).label],
                ['Paid', money(order.amountPaid) ?? money({ amount: order.price, currency: order.currency })],
                ['Paid on', formatDate(order.paidAt)],
                ['Changes', `${order.regenCount ?? 0} regenerated · ${order.editCount ?? 0} edited · ${order.chatCount ?? 0} chats`],
                ['Last error', order.lastError],
              ]} />
              {(order.cleanPdfUrl || order.previewUrl) && (
                <View style={local.buttons}>
                  {order.cleanPdfUrl && <Button compact title="Open PDF" onPress={() => openLink(order.cleanPdfUrl)} />}
                  {order.previewUrl && <Button compact secondary title="Open preview" onPress={() => openLink(order.previewUrl)} />}
                </View>
              )}
            </Section>
            <Section title="Trip">
              <InfoRows rows={[
                ['Visa for', input.visaCountry],
                ['Travelling from', input.fromCountry],
                ['Purpose', humanize(input.purpose)],
                ['Travellers', input.travellers ? String(input.travellers) : null],
                ['Dates', [input.startDate, input.endDate].filter(Boolean).join(' to ')],
                ['Flight booking', humanize(input.reservations?.flight)],
                ['Hotel booking', humanize(input.reservations?.hotel)],
                ...(input.segments ?? []).map((segment, index) => [
                  `Leg ${index + 1}`,
                  [[segment.from?.city, segment.to?.city].filter(Boolean).join(' to '), segment.date].filter(Boolean).join(' · '),
                ]),
              ]} />
            </Section>
            <Section title="Traveller">
              <InfoRows rows={[['Name', traveller.fullName || traveller.firstName], ['Email', traveller.email], ['Phone', phone]]} />
            </Section>
            {days.length > 0 && (
              <Section title={`${days.length} days`}>
                <InfoRows rows={days.map((day) => [
                  `Day ${day.day}`,
                  [day.title, [day.city, day.country].filter(Boolean).join(', '), day.date].filter(Boolean).join(' · '),
                ])} />
              </Section>
            )}
            {order.supportingDocuments?.length > 0 && (
              <Section title="Documents">
                {order.supportingDocuments.map((document, index) => (
                  <Pressable key={`${document.url}-${index}`} accessibilityRole="link" onPress={() => openLink(document.url)}
                    style={[local.document, index > 0 && local.divider]}>
                    <Text numberOfLines={1} style={local.link}>{document.name || `Document ${index + 1}`}</Text>
                  </Pressable>
                ))}
              </Section>
            )}
            <Section title="Record">
              <InfoRows rows={[['Reference', order.sessionId], ['Created', formatDate(order.createdAt)]]} />
            </Section>
          </ScrollView>
        )}
    </View>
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
  buttons: { flexDirection: 'row', gap: 10, paddingBottom: 12 },
  document: { paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderColor: colors.line },
  link: { color: colors.tealText, fontSize: 14, fontWeight: '600' },
});
