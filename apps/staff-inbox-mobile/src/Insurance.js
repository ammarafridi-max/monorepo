import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Mail, MessageCircle } from 'lucide-react-native';
import { withQuery } from './api.js';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, formatDate, InfoRows, Section, useRecord } from './Detail.js';
import { listTime } from './time.js';
import { Button, ErrorNote, Loading, Pill, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import { createdOptions, filterQuery } from './FilterModal.js';
import { Choices, leadName, money, openLink, pageOf, phoneText, statusOf, whatsappLink } from './travl.js';

const filterGroups = [
  { key: 'payment', label: 'Payment status', options: [
    { key: 'any', label: 'Any', query: {} },
    ...['PAID', 'PENDING', 'UNPAID', 'FAILED', 'REFUNDED'].map((value) => ({ key: value, label: statusOf(value).label, query: { paymentStatus: value } })),
  ] },
  { key: 'policy', label: 'Policy status', options: [
    { key: 'any', label: 'Any', query: {} },
    ...['ISSUED', 'PENDING', 'NOT_ISSUED', 'FAILED'].map((value) => ({ key: value, label: statusOf(value).label, query: { issuanceStatus: value } })),
  ] },
  { key: 'cover', label: 'Cover', options: [
    { key: 'any', label: 'Any', query: {} },
    { key: 'single', label: 'Single trip', query: { journeyType: 'single' } },
    { key: 'annual', label: 'Annual', query: { journeyType: 'annual' } },
    { key: 'biennial', label: 'Two years', query: { journeyType: 'biennial' } },
  ] },
  { key: 'created', label: 'Created', options: createdOptions },
];
const filterDefaults = { payment: 'any', policy: 'any', cover: 'any', created: 'any', from: null, to: null };
const paymentStatuses = ['UNPAID', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'];
const journeys = { single: 'Single trip', annual: 'Annual', biennial: 'Two years' };

function InsuranceRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const name = leadName(item);
  const status = statusOf(item.paymentStatus);
  const people = item.passengers?.length > 1 ? `+${item.passengers.length - 1}` : null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.body}>
        <View style={local.top}>
          <Text numberOfLines={1} style={local.name}>{[name, people].filter(Boolean).join(' ')}</Text>
          <Text style={local.time}>{listTime(item.createdAt)}</Text>
        </View>
        <View style={local.bottom}>
          <Text numberOfLines={1} style={local.detail}>
            {[item.region?.name, journeys[item.journeyType], item.startDate && `from ${item.startDate}`].filter(Boolean).join(' · ')}
          </Text>
          <Pill label={status.label} tone={status.tone} />
        </View>
      </View>
    </Pressable>
  );
}

export default function Insurance({ api, openRecord }) {
  const [values, setValues] = useState(filterDefaults);
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const load = useCallback(async (page) => pageOf(await api(withQuery('/insurance', {
    page, limit: 30, search: term, ...filterQuery(filterGroups, values),
  }))), [api, values, term]);
  const list = usePagedList(load);
  return (
    <ListScreen
      inset={20} title="Insurance" list={list} filterGroups={filterGroups} filterValues={values} filterDefaults={filterDefaults} setFilterValues={setValues} dateRange
      search={search} setSearch={setSearch} searchLabel="Search by name, email or policy"
      emptyText={term ? 'No matching applications.' : 'No insurance applications here.'}
      renderItem={({ item }) => <InsuranceRow item={item} onPress={() => openRecord({ type: 'insurance', id: item.id })} />}
    />
  );
}

export function InsuranceDetail({ api, id, goBack }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const load = useCallback(async () => (await api(`/insurance/${encodeURIComponent(id)}`)).data, [api, id]);
  const { record: application, setRecord, error, reload } = useRecord(load, goBack);
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);

  async function act(kind, path, options) {
    setBusy(kind);
    setActionError(null);
    setNotice(null);
    try {
      const result = await api(path, options);
      if (result?.data) setRecord(result.data);
      if (kind === 'resend') setNotice(result?.message ?? 'Policy email sent.');
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(null);
    }
  }

  const name = application ? leadName(application) : 'Insurance';
  const phone = phoneText(application?.mobile);
  const issued = application?.issuanceStatus === 'ISSUED' && application?.policyId;
  return (
    <View style={styles.page}>
      <DetailHeader avatar={false} title={name} subtitle={application?.email} goBack={goBack} phone={phone}
        actions={[
          application?.email && { icon: Mail, label: `Email ${name}`, onPress: () => openLink(`mailto:${application.email}`) },
          whatsappLink(application?.mobile) && { icon: MessageCircle, label: `WhatsApp ${name}`, onPress: () => openLink(whatsappLink(application.mobile)) },
        ]} />
      {error ? <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : reload} /></View>
        : !application ? <Loading /> : (
          <ScrollView contentContainerStyle={local.page}>
            <Section title="Payment status">
              <View style={{ paddingVertical: 12 }}>
                <Choices options={paymentStatuses} value={application.paymentStatus} busy={Boolean(busy)}
                  onChange={(paymentStatus) => act('status', `/insurance/${encodeURIComponent(id)}`, { method: 'PATCH', body: { paymentStatus } })} />
              </View>
            </Section>
            <ErrorNote error={actionError} />
            {notice && <Text style={local.notice}>{notice}</Text>}
            <Section title="Policy">
              <InfoRows rows={[
                ['Issuance', statusOf(application.issuanceStatus).label],
                ['Policy number', application.policyNumber],
                ['Policy email', application.policyEmail?.status && statusOf(application.policyEmail.status).label],
                ['Region', application.region?.name],
                ['Cover', journeys[application.journeyType]],
                ['Dates', [application.startDate, application.endDate].filter(Boolean).join(' to ')],
                ['Paid', money(application.amountPaid)],
                ['Supplier', application.supplier],
              ]} />
              {issued && (
                <View style={{ paddingBottom: 12, alignItems: 'flex-start' }}>
                  <Button compact secondary title="Resend policy email" busy={busy === 'resend'} disabled={Boolean(busy)}
                    onPress={() => act('resend', `/insurance/${encodeURIComponent(id)}/resend-policy-email`, { method: 'POST' })} />
                </View>
              )}
            </Section>
            <Section title="Insured">
              <InfoRows rows={(application.passengers ?? []).map((person, index) => [
                index === 0 ? 'Lead' : `Person ${index + 1}`,
                [[person.title, person.firstName, person.lastName].filter(Boolean).join(' '), person.dob && `born ${person.dob}`, person.nationality]
                  .filter(Boolean).join(' · '),
              ])} />
            </Section>
            <Section title="Contact">
              <InfoRows rows={[
                ['Email', application.email],
                ['Mobile', phone],
                ['Address', [application.streetAddress, application.addressLine2, application.city, application.country].filter(Boolean).join(', ')],
              ]} />
            </Section>
            <Section title="Record">
              <InfoRows rows={[
                ['Reference', application.sessionId],
                ['Created', formatDate(application.createdAt)],
                ['Issued', formatDate(application.issuedAt)],
                ['Transaction', application.transactionId],
              ]} />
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
  notice: { color: colors.successText, fontSize: 14, paddingHorizontal: 4 },
});
