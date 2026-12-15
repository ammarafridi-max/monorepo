import { randomBytes } from 'crypto';
import { AppError } from '@travel-suite/utils';
import { buildBookingFilter } from './filters.js';
import { toStripeMinorUnits } from '@travel-suite/utils/currency';

function idOf(ref) {
  const id = ref?._id ?? ref;
  return id ? String(id) : undefined;
}

function resolveServiceName(booking) {
  if (booking?.tripType === 'hourly') return 'Chauffeur Service';
  if (booking?.pickup?.type === 'airport' || booking?.dropoff?.type === 'airport') return 'Airport Transfer';
  return 'Chauffeur Service';
}

export function createLimoBookingService({ Booking, stripe, frontendUrl, pricing }) {
  const getVehiclesForTrip = (query) => pricing.getVehiclesForTrip(query);

  const authoritativeTotal = (booking) =>
    pricing.getAuthoritativeVehiclePrice({
      pickupZone: idOf(booking?.pickup?.zone),
      dropoffZone: idOf(booking?.dropoff?.zone),
      tripType: booking?.tripType,
      hoursBooked: booking?.hoursBooked,
      vehicleId: idOf(booking?.vehicle),
    });

  const getBookings = async (query = {}) => {
    const currentPage = Math.max(1, Number(query.page) || 1);
    const perPage = Math.min(200, Math.max(1, Number(query.limit) || 20));
    const filter = buildBookingFilter(query);
    const [bookings, total] = await Promise.all([
      Booking.find(filter).sort({ createdAt: -1 }).skip((currentPage - 1) * perPage).limit(perPage),
      Booking.countDocuments(filter),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    return {
      bookings,
      page: currentPage,
      pagination: { total, page: currentPage, limit: perPage, totalPages, hasNextPage: currentPage < totalPages, hasPrevPage: currentPage > 1 },
    };
  };

  const getBookingById = async (id) => {
    const booking = await Booking.findById(id);
    if (!booking) throw new AppError('Booking not found', 404);
    return booking;
  };

  const getBookingByReference = async (ref) => {
    const booking = await Booking.findOne({ bookingRef: ref });
    if (!booking) throw new AppError('Booking not found', 404);
    return booking;
  };

  const createBooking = async (data) => {
    let bookingRef;
    let isUnique = false;
    while (!isUnique) {
      bookingRef = randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
      isUnique = !(await Booking.exists({ bookingRef }));
    }
    return Booking.create({ ...data, bookingRef });
  };

  const updateBooking = async (id, payload) => {
    const booking = await Booking.findById(id);
    if (!booking) throw new AppError('Booking not found', 404);
    Object.assign(booking, payload);
    await booking.save();
    return booking;
  };

  const deleteBooking = async (id) => {
    const booking = await Booking.findByIdAndDelete(id);
    if (!booking) throw new AppError('Booking not found', 404);
  };

  const createCheckoutSession = async (booking) => {
    const total = Number(await authoritativeTotal(booking));
    if (!Number.isFinite(total) || total <= 0) {
      throw new AppError('Booking total could not be verified', 400);
    }
    const bookingCurrency = String(booking?.orderSummary?.currency || 'AED').toUpperCase();
    return stripe.checkout.sessions.create({
      customer_email: booking?.bookingDetails?.email,
      success_url: `${frontendUrl}/payment?id=${booking?._id}`,
      cancel_url: `${frontendUrl}/book/booking-details`,
      line_items: [
        {
          price_data: {
            currency: bookingCurrency.toLowerCase(),
            product_data: { name: resolveServiceName(booking) },
            unit_amount: toStripeMinorUnits(total, bookingCurrency),
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      metadata: {
        bookingId: booking._id.toString(),
        bookingRef: booking.bookingRef,
        sessionId: booking._id.toString(),
        productType: 'booking',
      },
      invoice_creation: { enabled: true },
      allow_promotion_codes: true,
    });
  };

  const getPaymentLink = async (id) => {
    const booking = await Booking.findById(id);
    if (!booking) throw new AppError('Booking not found', 404);
    if (booking.payment.status === 'paid') throw new AppError('This booking has already been paid.', 400);

    const session = await createCheckoutSession(booking);

    booking.payment.transactionId = session.id;
    booking.payment.status = 'pending';
    await booking.save();

    return session.url;
  };

  const refundByTransactionId = async (transactionId) => {
    const booking = await Booking.findOne({ 'payment.transactionId': transactionId });
    if (!booking) throw new AppError('Booking not found', 404);
    if (booking.payment.status !== 'paid') throw new AppError('Payment not completed', 400);

    const session = await stripe.checkout.sessions.retrieve(transactionId);
    if (!session.payment_intent) throw new AppError('PaymentIntent not found', 400);

    const refund = await stripe.refunds.create(
      { payment_intent: session.payment_intent },
      { idempotencyKey: `limo-refund-${transactionId}` },
    );

    booking.payment.status = 'refunded';
    booking.status = 'cancelled';
    await booking.save();

    return refund;
  };

  return {
    getVehiclesForTrip,
    getBookings,
    getBookingById,
    getBookingByReference,
    createBooking,
    updateBooking,
    deleteBooking,
    getPaymentLink,
    refundByTransactionId,
  };
}
