'use client';

import { useContext, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  Lock,
  Loader2,
  ArrowLeft,
  Mail,
  User,
} from 'lucide-react';
import { FaPaypal, FaStripe } from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import { TicketContext } from '../../contexts/TicketContext';
import { useCurrency } from '../../contexts/CurrencyContext';
import { useGetDummyTicket } from '../../hooks/dummy-tickets/useGetDummyTicket';
import { useStripePaymentUrl } from '../../hooks/dummy-tickets/useStripePaymentUrl';
import { usePayPalOrder } from '../../hooks/dummy-tickets/usePayPalOrder';
import { useDummyTicketPricing } from '../../hooks/pricing/useDummyTicketPricing';
import { useTicketQuote } from '../../hooks/dummy-tickets/useTicketQuote';
import { formatAmount, normalizeAmount } from '../../utils/currency';
import { getMetaBrowserIds, pixelInitiateCheckout } from '../../utils/pixel';
import { getOpenAIBrowserIds, openaiCheckoutStarted } from '../../utils/openaiPixel';
import { formatDate } from '../../utils/dates';
import { getTicketPriceByValidity } from '../../utils/dummyTicketPricing';
import PageLoader from '../../components/ui/v1/PageLoader';
import { ReviewSectionCard, ReviewRow as Row } from '../../components/ui/v1/ReviewCard';
import { useEditDummyTicketBooking } from '../../hooks/dummy-tickets/useEditDummyTicketBooking';
import { normalizePricingOptions } from '../../utils/dummyTicketPricing';
import {
  BookingDetailsEditor,
  EditActions,
  PassengersEditor,
  bookingDraftFrom,
  useEditor,
  validateBookingDraft,
  validatePassengers,
} from '../../components/shared/ticket/ReviewEditors';

const SectionCard = (props) => <ReviewSectionCard {...props} iconSize={12} />;

export default function TicketReviewDetailsPage({ onBeginCheckout, enablePayPal = false, searchPath = '/' }) {
  const router = useRouter();
  const [sessionId, setSessionId] = useState(null);
  useEffect(() => {
    setSessionId(localStorage.getItem('SESSION_ID') || '');
  }, []);
  const { type, from: searchFrom, hydrateFromOrder } = useContext(TicketContext);
  const { selectedCurrency, formatMoney } = useCurrency();
  const { pricing } = useDummyTicketPricing(selectedCurrency?.code);
  const { createStripePayment, isLoadingStripePaymentUrl, isErrorStripePaymentUrl } = useStripePaymentUrl();
  const { createPayPalOrder, isLoadingPayPalOrder } = usePayPalOrder();
  const { dummyTicket, isLoadingDummyTicket, isErrorDummyTicket } = useGetDummyTicket(sessionId);
  const [agreed, setAgreed] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('card');
  const { editDummyTicketBooking, isEditingDummyTicketBooking } = useEditDummyTicketBooking(sessionId);
  const bookingEditor = useEditor();
  const passengerEditor = useEditor();
  const [bookingDraft, setBookingDraft] = useState(null);
  const [passengerDraft, setPassengerDraft] = useState([]);

  const totalQuantity =
    Number(dummyTicket?.quantity?.adults || 0) +
    Number(dummyTicket?.quantity?.children || 0);
  const { quote, isLoadingQuote, isErrorQuote } = useTicketQuote(sessionId, selectedCurrency?.code);

  // The server prices the order; these locals only cover the window before the quote lands.
  const baseTicketPrice = getTicketPriceByValidity(pricing, dummyTicket?.ticketValidity);
  const localTicketPrice =
    baseTicketPrice === null
      ? null
      : normalizeAmount(formatMoney(baseTicketPrice, pricing?.currency).amount);
  const ticketPrice = quote ? quote.unitPrice : localTicketPrice;
  const totalAmount = quote
    ? quote.totalAmount
    : localTicketPrice === null
      ? null
      : normalizeAmount(localTicketPrice * totalQuantity);
  const currencyCode = quote?.currency || selectedCurrency?.code || pricing?.currency || '';

  const payPalQuote = quote?.payPal ?? null;
  const payPalUnavailable = Boolean(quote) && !payPalQuote;
  const payPalChargedSeparately = Boolean(payPalQuote) && payPalQuote.currency !== currencyCode;
  const payingWithPayPal = enablePayPal && paymentMethod === 'paypal' && !payPalUnavailable;
  const chargeCurrency = payingWithPayPal && payPalQuote ? payPalQuote.currency : currencyCode;
  const chargeTotal = payingWithPayPal && payPalQuote ? payPalQuote.totalAmount : totalAmount;

  useEffect(() => {
    if (sessionId === '') router.replace(searchPath);
  }, [sessionId, router, searchPath]);

  useEffect(() => {
    if (!searchFrom && dummyTicket) hydrateFromOrder(dummyTicket);
  }, [searchFrom, dummyTicket, hydrateFromOrder]);

  useEffect(() => {
    if (isErrorStripePaymentUrl) {
      toast.error('Could not get payment URL. Please send us an email.');
    }
  }, [isErrorStripePaymentUrl]);

  const isLoading = isLoadingStripePaymentUrl || isLoadingPayPalOrder;

  const handleConfirm = () => {
    if (!agreed || isLoading || !sessionId || chargeTotal === null) return;
    onBeginCheckout?.({
      currency: chargeCurrency,
      value: chargeTotal,
      items: [
        {
          item_name: `${type} flight reservation`,
          price: payingWithPayPal && payPalQuote ? payPalQuote.unitPrice : ticketPrice,
          quantity: totalQuantity,
        },
      ],
    });
    pixelInitiateCheckout({
      currency: chargeCurrency,
      value: chargeTotal,
      numItems: totalQuantity,
      eventId: `dummy-ticket-checkout:${sessionId}`,
    });
    openaiCheckoutStarted({ currency: chargeCurrency, value: chargeTotal });
    if (payingWithPayPal) {
      createPayPalOrder({ sessionId, currencyCode });
    } else {
      createStripePayment({ ...dummyTicket, totalAmount, currencyCode, ...getMetaBrowserIds(), ...getOpenAIBrowserIds() });
    }
  };

  if (sessionId === null || sessionId === '' || isLoadingDummyTicket) return <PageLoader />;

  if (isErrorDummyTicket || !dummyTicket || totalQuantity === 0) {
    return (
      <div className="max-w-lg mx-auto py-24 flex flex-col items-center text-center gap-5">
        <div>
          <p className="text-lg font-bold text-gray-900">This booking is no longer available</p>
          <p className="text-sm text-gray-500 mt-1">
            Your booking details could not be loaded. Start a new search and it takes about a minute.
          </p>
        </div>
        <Link
          href={searchPath}
          className="text-sm font-bold px-5 py-2.5 bg-primary-700 hover:bg-primary-800 text-white rounded-xl transition-colors"
        >
          Start a new booking
        </Link>
      </div>
    );
  }

  const depFlight = [
    dummyTicket?.flightDetails?.departureFlight?.segments?.[0]?.carrierCode,
    dummyTicket?.flightDetails?.departureFlight?.segments?.[0]?.flightNumber,
  ].filter(Boolean).join(' ') || '—';

  const retFlight = [
    dummyTicket?.flightDetails?.returnFlight?.segments?.[0]?.carrierCode,
    dummyTicket?.flightDetails?.returnFlight?.segments?.[0]?.flightNumber,
  ].filter(Boolean).join(' ') || null;

  const groupedPassengers = dummyTicket?.passengers?.reduce((acc, p) => {
    if (!acc[p.type]) acc[p.type] = [];
    acc[p.type].push(p);
    return acc;
  }, {}) || {};

  const typeLabel = (key) => key.charAt(0).toUpperCase() + key.slice(1);

  const passengerLabel = (index) => {
    const list = dummyTicket.passengers;
    const nth = list.slice(0, index + 1).filter((p) => p.type === list[index].type).length;
    return `${typeLabel(list[index].type)} ${nth}`;
  };

  const validityOptions = normalizePricingOptions(pricing);

  const basePayload = () => ({ ...dummyTicket, currency: currencyCode || dummyTicket.currency });

  function startBookingEdit() {
    setBookingDraft(bookingDraftFrom(dummyTicket));
    bookingEditor.setErrors({});
    bookingEditor.setEditing(true);
  }

  async function saveBooking(e) {
    e.preventDefault();
    const errors = validateBookingDraft(bookingDraft, dummyTicket.departureDate);
    bookingEditor.setErrors(errors);
    if (Object.keys(errors).length) return;
    try {
      await editDummyTicketBooking({
        ...basePayload(),
        email: bookingDraft.email.trim(),
        phoneNumber: bookingDraft.phoneNumber,
        ticketValidity: bookingDraft.ticketValidity,
        ticketDelivery: { immediate: bookingDraft.immediate, deliveryDate: bookingDraft.immediate ? null : bookingDraft.deliveryDate },
        message: bookingDraft.message,
      });
      bookingEditor.setEditing(false);
    } catch {
      return;
    }
  }

  function startPassengerEdit() {
    setPassengerDraft(dummyTicket.passengers.map((p) => ({ ...p })));
    passengerEditor.setErrors({});
    passengerEditor.setEditing(true);
  }

  async function savePassengers(e) {
    e.preventDefault();
    const errors = validatePassengers(passengerDraft);
    passengerEditor.setErrors(errors);
    if (Object.keys(errors).length) return;
    try {
      await editDummyTicketBooking({ ...basePayload(), passengers: passengerDraft });
      passengerEditor.setEditing(false);
    } catch {
      return;
    }
  }

  return (
    <div className="max-w-5xl mx-auto py-6">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">

        <div className="flex flex-col gap-5">

          <SectionCard title="Flight Details" editHref="/booking/select-flights">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
              <Row label="Trip Type"        value={dummyTicket?.type} />
              <Row label="From"             value={dummyTicket?.from} />
              <Row label="To"               value={dummyTicket?.to} />
              <Row label="Departure Date"   value={formatDate(dummyTicket?.departureDate)} />
              <Row label="Departure Flight" value={depFlight} />
              {dummyTicket?.type === 'Return' && (
                <>
                  <Row label="Return Date"   value={formatDate(dummyTicket?.returnDate)} />
                  {retFlight && <Row label="Return Flight" value={retFlight} />}
                </>
              )}
            </div>
          </SectionCard>

          <SectionCard
            title="Booking Details"
            action={
              <EditActions
                editing={bookingEditor.editing}
                saving={isEditingDummyTicketBooking}
                onEdit={startBookingEdit}
                onCancel={() => bookingEditor.setEditing(false)}
                formId="review-booking-form"
              />
            }
          >
            {bookingEditor.editing && bookingDraft ? (
              <form id="review-booking-form" onSubmit={saveBooking} noValidate>
                <BookingDetailsEditor
                  draft={bookingDraft}
                  setDraft={setBookingDraft}
                  errors={bookingEditor.errors}
                  validityOptions={validityOptions}
                  departureDate={dummyTicket?.departureDate}
                />
              </form>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
                <Row label="Email"          value={dummyTicket?.email} />
                <Row label="Phone"          value={`${dummyTicket?.phoneNumber?.code || ''}${dummyTicket?.phoneNumber?.digits || ''}`} />
                <Row label="Ticket Validity" value={dummyTicket?.ticketValidity} />
                <Row
                  label="Delivery"
                  value={dummyTicket?.ticketDelivery?.immediate ? 'Immediate' : formatDate(dummyTicket?.ticketDelivery?.deliveryDate)}
                />
                {dummyTicket?.message && <Row label="Message" value={dummyTicket.message} />}
              </div>
            )}
          </SectionCard>

          {dummyTicket?.passengers?.length > 0 && (
            <SectionCard
              title="Passengers"
              action={
                <EditActions
                  editing={passengerEditor.editing}
                  saving={isEditingDummyTicketBooking}
                  onEdit={startPassengerEdit}
                  onCancel={() => passengerEditor.setEditing(false)}
                  formId="review-passengers-form"
                />
              }
            >
              {passengerEditor.editing ? (
                <form id="review-passengers-form" onSubmit={savePassengers} noValidate>
                  <PassengersEditor
                    passengers={passengerDraft}
                    setPassengers={setPassengerDraft}
                    errors={passengerEditor.errors}
                    labelFor={passengerLabel}
                  />
                </form>
              ) : Object.entries(groupedPassengers).map(([key, list], groupIdx) =>
                list.map((p, i) => {
                  const isFirst = groupIdx === 0 && i === 0;
                  return (
                    <div key={`${key}-${i}`} className={!isFirst ? 'pt-4 mt-4 border-t border-gray-100' : ''}>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center shrink-0">
                          <User size={12} className="text-primary-700" />
                        </div>
                        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
                          {typeLabel(key)} {i + 1}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
                        <Row
                          label="Full Name"
                          value={[p.title, p.firstName, p.lastName].filter(Boolean).join(' ')}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </SectionCard>
          )}
        </div>

        <div className="lg:sticky lg:top-6 flex flex-col gap-4">

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 bg-gray-50 border-b border-gray-100">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Order Summary</p>
            </div>
            <div className="px-5 py-4 flex flex-col gap-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Price per ticket</span>
                <span className="font-medium text-gray-900">
                  {ticketPrice === null ? '—' : `${currencyCode} ${formatAmount(ticketPrice)}`}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Passengers</span>
                <span className="font-normal text-gray-900">{totalQuantity}</span>
              </div>
              <div className="border-t border-gray-100 pt-3 flex justify-between items-baseline">
                <span className="text-sm font-semibold text-gray-900">Total</span>
                <span className="text-2xl font-bold text-gray-900">
                  {totalAmount === null ? '—' : `${currencyCode} ${formatAmount(totalAmount)}`}
                </span>
              </div>
              {(isErrorQuote || (!isLoadingQuote && chargeTotal === null)) && (
                <p className="text-xs text-amber-700">
                  We could not price this booking just now. Please refresh, or email us and we will send you a
                  payment link.
                </p>
              )}
              {payingWithPayPal && payPalChargedSeparately && (
                <p className="text-xs text-gray-500">
                  PayPal does not accept {currencyCode}, so it will charge{' '}
                  <span className="font-semibold text-gray-700">
                    {payPalQuote.currency} {formatAmount(payPalQuote.totalAmount)}
                  </span>
                  .
                </p>
              )}
            </div>
            {dummyTicket?.email && (
              <div className="px-5 py-3 bg-primary-50 border-t border-primary-100">
                <p className="text-xs text-primary-700">
                  <Mail size={11} className="inline mr-1" />
                  Ticket will be sent to <span className="font-semibold">{dummyTicket.email}</span>
                </p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 flex flex-col gap-4">
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="sr-only peer"
              />
              <div
                aria-hidden="true"
                className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500 ${
                  agreed ? 'bg-primary-700 border-primary-700' : 'border-gray-300 hover:border-primary-400'
                }`}
              >
                {agreed && <Check size={11} strokeWidth={3} className="text-white" />}
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">
                I confirm all details above are correct and I agree to the{' '}
                <Link href="/terms-and-conditions" className="text-primary-700 hover:underline font-semibold">
                  Terms & Conditions
                </Link>{' '}
                and{' '}
                <Link href="/privacy-policy" className="text-primary-700 hover:underline font-semibold">
                  Privacy Policy
                </Link>
                .
              </p>
            </label>

            {enablePayPal && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`cursor-pointer flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                    paymentMethod === 'card'
                      ? 'border-primary-700 bg-primary-50 text-primary-700'
                      : 'border-gray-200 text-gray-500 hover:border-gray-300'
                  }`}
                >
                  <FaStripe size={22} />
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('paypal')}
                  disabled={payPalUnavailable}
                  title={payPalUnavailable ? 'PayPal cannot take this payment' : undefined}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    paymentMethod === 'paypal' && !payPalUnavailable
                      ? 'border-[#003087] bg-blue-50 text-[#003087]'
                      : 'border-gray-200 text-gray-500 hover:border-gray-300'
                  } ${payPalUnavailable ? '' : 'cursor-pointer'}`}
                >
                  <FaPaypal size={13} className="text-[#009cde]" />
                  PayPal
                </button>
              </div>
            )}

            <button
              onClick={handleConfirm}
              disabled={!agreed || isLoading || chargeTotal === null}
              className={`cursor-pointer w-full inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold py-3.5 rounded-xl transition-colors ${
                payingWithPayPal
                  ? 'bg-[#ffc439] hover:bg-[#f0b429] text-[#003087]'
                  : 'bg-accent-500 hover:bg-accent-600'
              }`}
            >
              {isLoading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Processing…
                </>
              ) : payingWithPayPal ? (
                <>
                  <FaPaypal size={15} className="text-[#003087]" />
                  <span className="text-[#003087]">Pay with PayPal</span>
                </>
              ) : (
                <>
                  <Lock size={14} />
                  Pay {currencyCode} {formatAmount(totalAmount)}
                </>
              )}
            </button>

            <p className="text-center text-xs text-gray-400">Secured by 256-bit SSL encryption</p>
          </div>

          <div className="text-center">
            <Link
              href="/booking/select-flights"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-gray-600 transition-colors"
            >
              <ArrowLeft size={13} /> Back to flights
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
