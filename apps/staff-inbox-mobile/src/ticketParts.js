const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function localDate(text) {
  const [year, month, day] = text.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function dayText(text) {
  if (!datePattern.test(text ?? '')) return text || null;
  return localDate(text).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function stampText(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })}`;
}

export function daysUntil(text, now = new Date()) {
  if (!datePattern.test(text ?? '')) return null;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return Math.round((localDate(text) - today) / 86_400_000);
}

export function deliveryOf(ticket, now = new Date()) {
  const delivery = ticket?.ticketDelivery ?? {};
  if (delivery.immediate) return { title: 'Deliver now', detail: 'Immediate delivery', tone: 'urgent', when: 'now' };
  const date = delivery.deliveryDate;
  const days = daysUntil(date, now);
  if (days === null) return { title: 'No delivery date', detail: 'Not set', tone: 'plain', when: null };
  const day = dayText(date);
  if (days === 0) return { title: 'Deliver today', detail: day, tone: 'urgent', when: 'today' };
  if (days < 0) return { title: 'Overdue', detail: `Was due ${day}`, tone: 'late', when: 'now' };
  if (days === 1) return { title: 'Deliver tomorrow', detail: day, tone: 'plain', when: day };
  return { title: `Deliver in ${days} days`, detail: day, tone: 'plain', when: day };
}

function flightCode(segment) {
  return `${segment?.carrierCode ?? ''} ${segment?.flightNumber ?? ''}`.trim();
}

export function flightRows(ticket) {
  const legs = [ticket?.flightDetails?.departureFlight, ticket?.flightDetails?.returnFlight];
  const rows = legs.map((flight, index) => {
    const segments = flight?.segments ?? [];
    if (!segments.length) return null;
    const first = segments[0];
    const last = segments.at(-1);
    return {
      key: index ? 'return' : 'outbound',
      from: first.departure?.iataCode || null,
      to: last.arrival?.iataCode || null,
      day: dayText(first.departure?.date),
      flights: segments.map(flightCode).filter(Boolean).join(', '),
      time: first.departure?.time || null,
      stops: segments.length - 1,
    };
  }).filter(Boolean);
  if (rows.length) return rows;
  if (!ticket?.from && !ticket?.to) return [];
  const outbound = { key: 'outbound', from: ticket.from, to: ticket.to, day: dayText(ticket.departureDate), flights: '', time: null, stops: 0 };
  const back = ticket.returnDate
    ? { key: 'return', from: ticket.to, to: ticket.from, day: dayText(ticket.returnDate), flights: '', time: null, stops: 0 }
    : null;
  return back ? [outbound, back] : [outbound];
}

export function passengerName(person) {
  const first = [person?.title, person?.firstName].filter(Boolean).join(' ');
  return [first, person?.lastName].filter(Boolean).join(' / ');
}

export function routeText(ticket) {
  const rows = flightRows(ticket);
  const outbound = rows[0];
  const route = outbound?.from && outbound?.to ? `${outbound.from} to ${outbound.to}` : null;
  return [route, ticket?.type].filter(Boolean).join(' · ');
}

export function progressSteps(ticket, { amount, now = new Date() } = {}) {
  const passengers = ticket?.passengers?.length ?? 0;
  const paid = ['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(ticket?.paymentStatus);
  const method = ticket?.paymentMethod === 'paypal' ? 'PayPal' : 'Card via Stripe';
  const steps = [{
    state: 'done', title: 'Booked',
    detail: [stampText(ticket?.createdAt), passengers ? `${passengers} passenger${passengers === 1 ? '' : 's'}` : null].filter(Boolean).join(' · '),
  }];
  if (!paid) {
    steps.push({ state: 'now', title: 'Not paid yet', detail: 'Waiting for the customer to pay' });
    return steps;
  }
  steps.push({ state: 'done', title: amount ? `Paid ${amount}` : 'Paid', detail: [stampText(ticket.paidAt), method].filter(Boolean).join(' · ') });
  if (ticket.paymentStatus !== 'PAID') {
    steps.push({ state: 'done', tone: 'danger', title: ticket.paymentStatus === 'REFUNDED' ? 'Refunded' : 'Partly refunded', detail: stampText(ticket.refundedAt) ?? '' });
    return steps;
  }
  const delivered = ticket.orderStatus === 'DELIVERED';
  if (ticket.reservationSentAt) {
    steps.push({ state: 'done', title: 'Reservation sent', detail: [stampText(ticket.reservationSentAt), ticket.email].filter(Boolean).join(' · ') });
  } else if (!delivered) {
    const due = deliveryOf(ticket, now);
    const title = due.when === 'now' ? 'Send reservation now' : due.when === 'today' ? 'Send reservation today' : due.when ? `Send reservation ${due.when}` : 'Send reservation';
    const lead = ticket.orderStatus === 'PROGRESS' ? 'In progress' : due.detail && due.when ? `Due ${due.detail}` : null;
    steps.push({ state: 'now', title, detail: [lead, ticket.email ? `email the PDF to ${ticket.email}` : null].filter(Boolean).join(' · ') });
  }
  steps.push(delivered
    ? { state: 'done', title: 'Delivered', detail: ticket.reservationSentAt ? 'The customer has the PDF' : 'Marked delivered' }
    : { state: 'next', title: 'Delivered', detail: 'Last step, after the customer has the PDF' });
  return steps;
}

export function canRefund(ticket) {
  return ticket?.paymentStatus === 'PAID' && Boolean(ticket.transactionId) && ticket.paymentMethod !== 'paypal';
}
