import { logger } from '@travel-suite/utils';
import { googleClickIdsFrom } from '@travel-suite/google-ads-conversions';
import { fromStripeMinorUnits } from '@travel-suite/utils/currency';
import { metaUser, toE164 } from '@travel-suite/utils/contact';
import { reportGa4PurchaseOnce } from '@travel-suite/utils/ga4';
import BookingSchema from './schema.js';
import { deliverPaymentConfirmations } from './confirmation-delivery.js';
import { getOrRegisterModel } from '@travel-suite/utils/model';


export function createBookingPaymentHandler({ db, notifications, metaCapi, googleAds, ga4, frontendUrl, staffAlerts = null }) {
  const Booking = getOrRegisterModel(db, 'booking', BookingSchema);

  const reportPurchaseToMeta = async (booking) => {
    if (!metaCapi?.isConfigured?.()) return;
    const { firstName, lastName, title, email, phoneNumber } = booking.bookingDetails || {};
    try {
      await metaCapi.trackPurchase({
        eventId: `limo-booking:${booking._id}`,
        eventSourceUrl: frontendUrl ? `${frontendUrl}/payment` : undefined,
        value: booking.payment.amount,
        currency: booking.payment.currency,
        user: metaUser({
          email,
          phone: phoneNumber,
          firstName,
          lastName,
          title,
          currency: booking.payment.currency,
          attribution: booking.attribution,
          metaAttribution: booking.metaAttribution,
          createdAt: booking.createdAt,
        }),
      });
    } catch (err) {
      logger.warn('[limo-bookings] Meta purchase event failed', { bookingId: String(booking._id), error: err.message });
    }
  };

  const reportConversionToGoogleAds = async (booking) => {
    if (!googleAds?.isConfigured?.()) return;
    const { email, phoneNumber } = booking.bookingDetails || {};
    try {
      await googleAds.uploadConversion({
        ...googleClickIdsFrom(booking.attribution),
        email,
        phone: toE164(phoneNumber?.code, phoneNumber?.number),
        orderId: String(booking._id),
        value: booking.payment.amount,
        currency: booking.payment.currency,
        conversionTime: new Date(),
      });
    } catch (err) {
      logger.warn('[limo-bookings] Google Ads conversion upload failed', { bookingId: String(booking._id), error: err.message });
    }
  };

  return async (session) => {
    const bookingId = session.metadata?.bookingId;
    const booking = await Booking.findById(bookingId);

    if (!booking) {
      logger.warn('[limo-bookings] Booking not found for paid session', { bookingId });
      return;
    }

    booking.payment.status = 'paid';
    booking.payment.transactionId = session.id;
    const paidCurrency = session.currency ? session.currency.toUpperCase() : booking.payment.currency;
    booking.payment.amount = session.amount_total
      ? fromStripeMinorUnits(session.amount_total, paidCurrency)
      : booking.payment.amount;
    booking.payment.currency = paidCurrency;
    booking.status = 'pending';
    await booking.save();

    await reportGa4PurchaseOnce({
      ga4,
      Model: Booking,
      filter: { _id: booking._id },
      purchase: {
        transactionId: session.id,
        value: booking.payment.amount,
        currency: booking.payment.currency,
        occurredAt: new Date(),
        items: [{
          item_name: booking.pickup?.type === 'airport' || booking.dropoff?.type === 'airport' ? 'Airport Transfer' : 'Chauffeur Service',
          quantity: 1,
          price: booking.payment.amount,
        }],
      },
      logger,
      label: 'limo-bookings',
    });

    const { firstName, lastName, email } = booking.bookingDetails || {};
    await staffAlerts?.notify({
      key: `limo-booking:${booking._id}`,
      body: `New booking from ${[firstName, lastName].filter(Boolean).join(' ') || email || 'a customer'}`,
      data: { type: 'limoOrder', id: String(booking._id) },
    });

    await deliverPaymentConfirmations({ Booking, booking, notifications });

    await reportPurchaseToMeta(booking);

    await reportConversionToGoogleAds(booking);
  };
}
