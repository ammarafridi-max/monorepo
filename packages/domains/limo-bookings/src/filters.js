import { attributionChannelFilter, escapeRegex, instantRange } from '@travel-suite/utils';

const STATUSES = ['pending', 'confirmed', 'assigned', 'in-progress', 'completed', 'cancelled'];
const PAYMENT_STATUSES = ['paid', 'unpaid', 'failed', 'pending', 'refunded'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function buildBookingFilter(query = {}) {
  const filter = { ...attributionChannelFilter(query.channel) };
  if (STATUSES.includes(query.status)) filter.status = query.status;
  if (PAYMENT_STATUSES.includes(query.paymentStatus)) filter['payment.status'] = query.paymentStatus;

  const pickup = {};
  if (DAY.test(query.pickupFrom ?? '')) pickup.$gte = query.pickupFrom;
  if (DAY.test(query.pickupTo ?? '')) pickup.$lte = query.pickupTo;
  if (Object.keys(pickup).length) filter.pickupDate = pickup;

  const created = instantRange(query.createdFrom, query.createdTo);
  if (created) filter.createdAt = created;

  const term = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';
  if (term) {
    const pattern = new RegExp(escapeRegex(term), 'i');
    const digits = term.replace(/\D/g, '');
    filter.$or = [
      { 'bookingDetails.firstName': pattern },
      { 'bookingDetails.lastName': pattern },
      { 'bookingDetails.email': pattern },
      { bookingRef: pattern },
      ...(digits.length >= 4 ? [{
        $expr: { $regexMatch: { input: { $toString: '$bookingDetails.phoneNumber.number' }, regex: escapeRegex(digits) } },
      }] : []),
    ];
  }
  return filter;
}
