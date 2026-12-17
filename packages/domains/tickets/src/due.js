const dubaiDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai', year: 'numeric', month: '2-digit', day: '2-digit' });

export function dubaiToday(now = new Date()) {
  return dubaiDay.format(now);
}

export function deliveryDueFilter(today = dubaiToday()) {
  return {
    $or: [
      { 'ticketDelivery.immediate': true },
      { 'ticketDelivery.deliveryDate': { $in: [null, ''] } },
      { 'ticketDelivery.deliveryDate': { $lt: `${today}~` } },
    ],
  };
}

export function deliveryLaterFilter(today = dubaiToday()) {
  return { 'ticketDelivery.immediate': { $ne: true }, 'ticketDelivery.deliveryDate': { $gt: `${today}~` } };
}

export function ticketsToDeliverFilter(today = dubaiToday()) {
  return { paymentStatus: 'PAID', orderStatus: 'PENDING', ...deliveryDueFilter(today) };
}

export function deliveryWindowFilter(due, today = dubaiToday()) {
  if (due === 'now') return deliveryDueFilter(today);
  if (due === 'later') return deliveryLaterFilter(today);
  return null;
}
