import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Mail, MessageCircle } from 'lucide-react-native';
import { withQuery } from './api.js';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, formatDate, InfoRows, Section, useRecord } from './Detail.js';
import { listTime } from './time.js';
import { Button, Chip, ErrorNote, Loading, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import { createdOptions, filterQuery } from './FilterModal.js';
import { Choices, leadName, money, openLink, pageOf, phoneText, statusOf, whatsappLink } from './travl.js';

const filterGroups = [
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
const stages = [
  { key: 'paid', label: 'Paid', query: { paymentStatus: 'PAID' } },
  { key: 'pending', label: 'Payment pending', query: { paymentStatus: 'PENDING' } },
  { key: 'unpaid', label: 'Unpaid', query: { paymentStatus: 'UNPAID' } },
  { key: 'failed', label: 'Failed', query: { paymentStatus: 'FAILED' } },
  { key: 'refunded', label: 'Refunded', query: { paymentStatus: 'REFUNDED' } },
  { key: 'all', label: 'All', query: {} },
];
const filterDefaults = { policy: 'any', cover: 'any', created: 'any', from: null, to: null };
const paymentStatuses = ['UNPAID', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'];
const journeys = { single: 'Single trip', annual: 'Annual', biennial: 'Two years' };
const paymentWords = { PAID: 'Paid', UNPAID: 'Unpaid', PENDING: 'Payment pending', FAILED: 'Failed', REFUNDED: 'Refunded' };
const policyWords = { ISSUED: 'Issued', PENDING: 'Issuing', NOT_ISSUED: 'Not issued', FAILED: 'Not issued' };
const datePattern = /^\d{4}-\d{2}-\d{2}/;

function startOf(item) {
  const date = String(item.startDate ?? '');
  if (!datePattern.test(date)) return null;
  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  const start = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((start - today) / 86_400_000);
  if (days === 0) return { text: 'Starts today', soon: true };
  if (days === 1) return { text: 'Starts tomorrow', soon: true };
  return { text: start.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) };
}

function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today.toISOString();
}

function InsuranceRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const name = leadName(item);
  const others = item.passengers?.length > 1 ? `+${item.passengers.length - 1}` : null;
  const start = startOf(item);
  const paid = item.paymentStatus === 'PAID';
  const policyColor = { ISSUED: colors.successText, PENDING: colors.orangeText, NOT_ISSUED: colors.muted, FAILED: colors.danger }[item.issuanceStatus];
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.body}>
        <Text numberOfLines={1} style={local.name}>
          {name}{others ? <Text style={local.others}> {others}</Text> : null}
        </Text>
        <Text numberOfLines={1} style={local.detail}>{[item.region?.name, journeys[item.journeyType]].filter(Boolean).join(' · ')}</Text>
      </View>
      <View style={local.side}>
        {start ? (
          <View style={local.start}>
            {start.soon && <View style={local.startDot} />}
            <Text style={[local.startText, start.soon && local.startSoon]}>{start.text}</Text>
          </View>
        ) : <Text style={local.time}>{listTime(item.createdAt)}</Text>}
        <Text style={local.statusLine} numberOfLines={1}>
          <Text style={paid ? local.paid : local.unpaid}>{paymentWords[item.paymentStatus] ?? statusOf(item.paymentStatus).label}</Text>
          {paid && policyWords[item.issuanceStatus] ? (
            <>
              <Text style={local.paid}> · </Text>
              <Text style={[local.policy, { color: policyColor }]}>{policyWords[item.issuanceStatus]}</Text>
            </>
          ) : null}
        </Text>
      </View>
    </Pressable>
  );
}

export default function Insurance({ api, openRecord }) {
  const [stage, setStage] = useState('paid');
  const [values, setValues] = useState(filterDefaults);
  const [search, setSearch] = useState('');
  const [counts, setCounts] = useState(null);
  const term = useDebounced(search.trim());
  const stageQuery = stages.find((entry) => entry.key === stage).query;
  const load = useCallback(async (page) => pageOf(await api(withQuery('/insurance', {
    page, limit: 30, search: term, ...filterQuery(filterGroups, values), ...stageQuery,
  }))), [api, values, term, stageQuery]);
  const list = usePagedList(load);

  useEffect(() => {
    if (list.refreshing) return undefined;
    let active = true;
    const count = async (query) => pageOf(await api(withQuery('/insurance', { page: 1, limit: 1, ...query }))).total;
    Promise.all([count({ paymentStatus: 'PAID', createdFrom: startOfToday() }), count({ paymentStatus: 'PENDING' })])
      .then(([today, pending]) => { if (active) setCounts({ today, pending }); })
      .catch(() => {});
    return () => { active = false; };
  }, [api, list.refreshing]);

  const subtitle = counts ? [`${counts.today} sold today`, counts.pending ? `${counts.pending} payment pending` : null].filter(Boolean).join(', ') : '';
  return (
    <ListScreen
      inset={20} title="Insurance" subtitle={subtitle} carded list={list} filterGroups={filterGroups} filterValues={values}
      filterDefaults={filterDefaults} setFilterValues={setValues} dateRange
      chips={stages.map((entry) => (
        <Chip key={entry.key} active={stage === entry.key} onPress={() => setStage(entry.key)}
          label={entry.key === 'pending' && counts?.pending ? `${entry.label} · ${counts.pending}` : entry.label} />
      ))}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  body: { flex: 1, gap: 3 },
  others: { color: colors.muted, fontWeight: '600' },
  side: { alignItems: 'flex-end', gap: 3, flexShrink: 0 },
  start: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  startDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.alert },
  startText: { color: colors.muted, fontSize: 13 },
  startSoon: { color: colors.amberText, fontWeight: '700' },
  statusLine: { fontSize: 12 },
  paid: { color: colors.muted, fontSize: 12 },
  unpaid: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  policy: { fontSize: 12, fontWeight: '700' },
  name: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  time: { color: colors.muted, fontSize: 12 },
  detail: { flex: 1, color: colors.muted, fontSize: 13 },
  page: { padding: 16, gap: 18, paddingBottom: 40 },
  notice: { color: colors.successText, fontSize: 14, paddingHorizontal: 4 },
});
