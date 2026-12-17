import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Calendar, Check, CheckCheck, CircleDashed, Clock, FileText, Mail, MessageCircle, Paperclip, Plane, ShieldCheck, Undo2 } from 'lucide-react-native';
import BottomSheet from './BottomSheet.js';
import { DetailHeader, InfoRows, Section, useRecord } from './Detail.js';
import { hasRole } from './limo.js';
import { ConfirmDialog, OptionsMenu } from './Popups.js';
import { canRefund, deliveryOf, flightRows, passengerName, progressSteps, routeText, stampText } from './ticketParts.js';
import { pickPdf, SendReservation } from './Tickets.js';
import { Button, ErrorNote, Loading, TextButton, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { leadName, money, openLink, statusOf, whatsappLink } from './travl.js';

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function reservationText({ ticket, user, brand }) {
  const first = ticket.passengers?.[0]?.firstName ?? 'there';
  const agent = user?.name?.split(/\s+/)[0] ?? '';
  return {
    subject: `Your flight reservation from ${brand}`,
    body: `Hi ${first},\n\nThank you for choosing ${brand}. Your flight reservation is attached to this email.\n\nIf you need anything else, just reply to this email.\n\nThanks,\n${agent}\n${brand}`,
  };
}

function DashedLine() {
  const local = useStyles(makeLocal);
  return <View style={local.dashClip}><View style={local.dash} /></View>;
}

function Flights({ ticket }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const rows = flightRows(ticket);
  if (!rows.length) return null;
  return (
    <Section title="Flights" aside={ticket.ticketValidity ? <Text style={local.aside}>{ticket.ticketValidity.toLowerCase()}</Text> : null}>
      {rows.map((row, index) => (
        <View key={row.key}>
          {index > 0 && <DashedLine />}
          <View style={local.flight}>
            <Text style={local.flightDay} numberOfLines={1}>
              {[row.day, row.time, row.stops ? `${row.stops} stop${row.stops === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ')}
            </Text>
            <View style={local.flightTop}>
              <Text style={local.code} numberOfLines={1}>{row.from}</Text>
              <Plane size={16} color={row.key === 'return' ? colors.blueText : colors.teal} strokeWidth={2} />
              <Text style={local.code} numberOfLines={1}>{row.to}</Text>
              <View style={{ flex: 1 }} />
              {row.flights ? <Text style={local.flightNumber} numberOfLines={1}>{row.flights}</Text> : null}
            </View>
          </View>
        </View>
      ))}
    </Section>
  );
}

function IconBadge({ icon: Icon, background, color }) {
  const local = useStyles(makeLocal);
  return <View style={[local.badge, { backgroundColor: background }]}><Icon size={19} color={color} strokeWidth={2.2} /></View>;
}

function Timeline({ steps }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <View style={local.timeline}>
      {steps.map((step, index) => {
        const last = index === steps.length - 1;
        const doneColor = step.tone === 'danger' ? colors.danger : colors.teal;
        return (
          <View key={`${step.title}-${index}`} style={local.step}>
            <View style={local.rail}>
              {step.state === 'done' ? (
                <View style={[local.dot, { backgroundColor: doneColor }]}><Check size={13} color={colors.onTeal} strokeWidth={3} /></View>
              ) : step.state === 'now' ? (
                <View style={[local.dot, local.dotNow]}><View style={local.dotCore} /></View>
              ) : <View style={[local.dot, local.dotNext]} />}
              {!last && <View style={[local.line, step.state === 'done' && { backgroundColor: doneColor }]} />}
            </View>
            <View style={[local.stepBody, !last && { paddingBottom: 18 }]}>
              <View style={local.stepHead}>
                <Text style={[local.stepTitle, step.state === 'next' && { color: colors.muted }]}>{step.title}</Text>
                {step.badge && <PaymentMark method={step.badge} />}
              </View>
              {step.detail ? <Text style={local.stepDetail}>{step.detail}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function PaymentMark({ method }) {
  const local = useStyles(makeLocal);
  const paypal = method === 'paypal';
  return (
    <View accessibilityLabel={paypal ? 'Paid with PayPal' : 'Paid with Stripe'} style={[local.mark, { backgroundColor: paypal ? '#003087' : '#635BFF' }]}>
      <Text style={local.markText}>{paypal ? 'PayPal' : 'stripe'}</Text>
    </View>
  );
}

export function TicketDetail({ api, id, goBack, user, organization, brand = 'Travl' }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const path = `/tickets/${encodeURIComponent(id)}`;
  const load = useCallback(async () => (await api(path)).data, [api, path]);
  const { record: ticket, setRecord, error, reload } = useRecord(load, goBack);
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [dateSheet, setDateSheet] = useState(false);
  const [date, setDate] = useState('');
  const [sending, setSending] = useState(null);
  const [refunding, setRefunding] = useState(false);
  const [refundError, setRefundError] = useState(null);
  const admin = hasRole(organization, 'admin');

  async function act(kind, suffix, body) {
    setBusy(kind);
    setActionError(null);
    setNotice(null);
    try {
      const result = await api(`${path}${suffix}`, { method: 'PATCH', body });
      setRecord((current) => ({ ...current, ...result.data }));
      return true;
    } catch (err) {
      setActionError(err.message);
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function changeDelivery(body) {
    if (await act('date', '/delivery', body)) {
      setDate('');
      setDateSheet(false);
    }
  }

  async function openReservation() {
    setBusy('file');
    setActionError(null);
    try {
      const response = await fetch(`${api.origin.replace(/\/$/, '')}/api${path}/reservation`, {
        method: 'HEAD', headers: { Authorization: `Bearer ${await api.passToken()}` },
      });
      if (!response.url || response.url.includes('/api/tickets/')) throw new Error('The reservation file could not be opened.');
      openLink(response.url);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(null);
    }
  }

  async function attach() {
    setActionError(null);
    const picked = await pickPdf();
    if (picked.error) setActionError(picked.error);
    else if (picked.file) setSending(picked.file);
  }

  async function refund() {
    setBusy('refund');
    setRefundError(null);
    try {
      await api(`/tickets/refund/${encodeURIComponent(ticket.transactionId)}`, { method: 'POST' });
      setRefunding(false);
      setNotice('Refunded. Stripe returns the money to the customer\'s card in 5 to 10 days.');
      await reload();
    } catch (err) {
      setRefundError(err.message);
    } finally {
      setBusy(null);
    }
  }

  const name = ticket ? leadName(ticket) : 'Ticket';
  const chat = whatsappLink(ticket?.phoneNumber);
  const amount = ticket ? money(ticket.amountPaid) ?? money({ amount: ticket.totalAmount, currency: ticket.currency }) : null;
  const active = ticket?.paymentStatus === 'PAID';
  const delivered = ticket?.orderStatus === 'DELIVERED';
  const hasReservation = Boolean(ticket?.reservationFile?.publicId || ticket?.reservationUrl);
  const delivery = ticket ? deliveryOf(ticket) : null;
  const deliveryLook = {
    urgent: [colors.amberWash, colors.amberText],
    late: [colors.dangerWash, colors.danger],
    plain: [colors.wash, colors.tealText],
  }[delivery?.tone ?? 'plain'];
  const statusItem = (status, label, icon) => active && ticket.orderStatus !== status
    && { icon, label, onPress: () => { void act('status', '/order-status', { orderStatus: status }); } };
  const firstName = ticket?.passengers?.[0]?.firstName || 'the customer';

  return (
    <View style={styles.page}>
      <DetailHeader avatar={false} title={name} subtitle={ticket ? routeText(ticket) : null} goBack={goBack}>
        {ticket && (
          <OptionsMenu items={[
            chat && { icon: MessageCircle, label: 'WhatsApp', onPress: () => openLink(chat) },
            ticket.email && { icon: Mail, label: 'Email', onPress: () => openLink(`mailto:${ticket.email}`) },
            statusItem('PENDING', 'Mark as pending', CircleDashed),
            statusItem('PROGRESS', 'Mark in progress', Clock),
            statusItem('DELIVERED', 'Mark delivered', CheckCheck),
            admin && canRefund(ticket) && { icon: Undo2, label: 'Refund', tone: 'danger', note: 'Admin', onPress: () => { setRefundError(null); setRefunding(true); } },
          ]} />
        )}
      </DetailHeader>
      {error ? <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : reload} /></View>
        : !ticket ? <Loading /> : (
          <ScrollView contentContainerStyle={local.page}>
            <ErrorNote error={actionError} />
            {notice && <Text style={local.notice}>{notice}</Text>}
            <Flights ticket={ticket} />
            {active && !delivered && (
              <Section>
                <View style={local.cardRow}>
                  <IconBadge icon={Calendar} background={deliveryLook[0]} color={deliveryLook[1]} />
                  <View style={local.cardText}>
                    <Text style={local.cardTitle}>{delivery.title}</Text>
                    <Text style={local.cardDetail}>{delivery.detail}</Text>
                  </View>
                  {busy === 'date' ? <ActivityIndicator color={colors.teal} />
                    : <TextButton compact title="Change" disabled={Boolean(busy)} onPress={() => setDateSheet(true)} />}
                </View>
              </Section>
            )}
            {active && (
              <Section>
                <View style={local.cardRow}>
                  <Pressable accessibilityRole={hasReservation ? 'button' : undefined} accessibilityLabel={hasReservation ? 'Open the reservation PDF' : undefined}
                    disabled={!hasReservation || Boolean(busy)} onPress={openReservation} style={local.cardPress}>
                    <IconBadge icon={FileText} background={colors.tile} color={colors.muted} />
                    <View style={local.cardText}>
                      <Text style={local.cardTitle}>Reservation</Text>
                      <Text style={local.cardDetail}>
                        {ticket.reservationSentAt ? `Sent ${stampText(ticket.reservationSentAt)}${hasReservation ? ' · tap to open' : ''}` : 'Not sent yet'}
                      </Text>
                    </View>
                    {busy === 'file' && <ActivityIndicator color={colors.teal} />}
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={hasReservation ? 'Attach and send the reservation again' : 'Attach and send the reservation'}
                    hitSlop={6} disabled={Boolean(busy)} onPress={attach}
                    style={({ pressed }) => [local.attach, (pressed || busy) && { opacity: 0.5 }]}>
                    <Paperclip size={20} color={colors.tealText} strokeWidth={2.2} />
                  </Pressable>
                </View>
              </Section>
            )}
            <Section title="Progress">
              <Timeline steps={progressSteps(ticket, { amount: admin ? amount : null })} />
            </Section>
            <Section title="Passengers">
              <InfoRows rows={(ticket.passengers ?? []).map((person, index) => [
                index === 0 ? 'Lead' : `Passenger ${index + 1}`, passengerName(person),
              ])} />
            </Section>
            {ticket.message ? (
              <Section title="Customer message">
                <Text style={local.message} selectable>{ticket.message}</Text>
              </Section>
            ) : null}
            {admin && (
              <Section title="Payment" aside={(
                <View style={local.adminTag}>
                  <ShieldCheck size={12} color={colors.muted} strokeWidth={2.2} />
                  <Text style={local.aside}>Admins only</Text>
                </View>
              )}>
                <InfoRows rows={[
                  ['Amount', amount],
                  ['Status', statusOf(ticket.paymentStatus).label],
                  ['Method', ticket.paymentMethod === 'paypal' ? 'PayPal' : ticket.paymentStatus === 'UNPAID' ? null : 'Card via Stripe'],
                  ['Paid on', stampText(ticket.paidAt)],
                  ['Refunded on', stampText(ticket.refundedAt)],
                  ['Handled by', ticket.handledBy?.name],
                  ['Reference', ticket.sessionId],
                ]} />
              </Section>
            )}
          </ScrollView>
        )}
      <BottomSheet visible={dateSheet} title="Delivery date" onClose={() => { if (!busy) setDateSheet(false); }}>
        <View style={local.sheet}>
          <Text style={local.cardDetail}>{delivery ? `${delivery.title}${delivery.detail && delivery.detail !== 'Not set' ? `, ${delivery.detail}` : ''}` : ''}</Text>
          <View style={local.dateRow}>
            <TextInput style={[local.field, { flex: 1 }]} value={date} onChangeText={setDate} maxLength={10}
              placeholder="YYYY-MM-DD" placeholderTextColor={colors.muted} accessibilityLabel="New delivery date"
              autoCorrect={false} editable={!busy} />
            <Button compact title="Set date" busy={busy === 'date'} disabled={Boolean(busy) || !datePattern.test(date)}
              onPress={() => changeDelivery({ deliveryDate: date })} />
          </View>
          {ticket && !ticket.ticketDelivery?.immediate && (
            <View style={{ alignItems: 'flex-start' }}>
              <TextButton compact title="Deliver immediately" disabled={Boolean(busy)} onPress={() => changeDelivery({ immediate: true })} />
            </View>
          )}
          <ErrorNote error={dateSheet ? actionError : null} />
        </View>
      </BottomSheet>
      <BottomSheet visible={Boolean(sending)} title="Send reservation" onClose={() => setSending(null)}>
        {ticket && sending && (
          <SendReservation api={api} path={`${path}/send-reservation`} preset={reservationText({ ticket, user, brand })} initialFile={sending}
            onCancel={() => setSending(null)}
            onSent={(updated) => { setSending(null); setRecord((current) => ({ ...current, ...updated })); setNotice('Reservation sent. The ticket is now delivered.'); }} />
        )}
      </BottomSheet>
      <ConfirmDialog visible={refunding} icon={Undo2} title={`Refund ${amount ?? 'this order'} to ${firstName}?`}
        message="The full amount goes back to the card used to pay. Stripe takes 5 to 10 days to return it, and a refund can't be undone."
        action={amount ? `Refund ${amount}` : 'Refund'} busy={busy === 'refund'} error={refundError}
        onConfirm={refund} onCancel={() => setRefunding(false)} />
    </View>
  );
}

const makeLocal = (colors) => ({
  page: { padding: 16, gap: 14, paddingBottom: 40 },
  notice: { color: colors.successText, fontSize: 14, fontWeight: '600', paddingHorizontal: 4 },
  aside: { color: colors.muted, fontSize: 12 },
  adminTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flight: { paddingVertical: 12, gap: 3 },
  flightTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  code: { color: colors.ink, fontSize: 19, fontWeight: '800', flexShrink: 1 },
  flightNumber: { color: colors.chipText, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  flightDay: { color: colors.muted, fontSize: 12.5 },
  dashClip: { height: 1.5, overflow: 'hidden' },
  dash: { height: 6, borderWidth: 1.5, borderColor: colors.line, borderStyle: 'dashed', borderRadius: 1 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  cardPress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardText: { flex: 1, gap: 2 },
  cardTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  cardDetail: { color: colors.muted, fontSize: 12.5 },
  badge: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  attach: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  timeline: { paddingVertical: 14 },
  step: { flexDirection: 'row', gap: 12 },
  rail: { width: 24, alignItems: 'center' },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dotNow: { backgroundColor: colors.amberWash, borderWidth: 2, borderColor: colors.alert },
  dotCore: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.alert },
  dotNext: { backgroundColor: colors.paper, borderWidth: 2, borderColor: colors.line },
  line: { flex: 1, width: 2, marginTop: 4, backgroundColor: colors.line },
  stepBody: { flex: 1, gap: 2 },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  stepTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  mark: { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 1.5 },
  markText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800', letterSpacing: -0.2 },
  stepDetail: { color: colors.muted, fontSize: 12.5, lineHeight: 17 },
  message: { color: colors.ink, fontSize: 14, lineHeight: 20, paddingVertical: 12 },
  sheet: { gap: 12, paddingHorizontal: 6, paddingBottom: 6 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  field: {
    backgroundColor: colors.canvas, borderWidth: 1.5, borderColor: colors.line, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8, fontSize: 14, color: colors.ink,
  },
});
