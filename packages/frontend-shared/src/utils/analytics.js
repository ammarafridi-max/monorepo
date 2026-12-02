import ReactGA from 'react-ga4';
const GA4_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID;

const isProduction = process.env.NODE_ENV === 'production';
const COMMISSION_RATE = Number(process.env.NEXT_PUBLIC_COMMISSION_RATE);

const isAdminPath = () =>
  typeof window !== 'undefined' &&
  window.location.pathname.startsWith('/admin');

const shouldTrackAnalytics = () => isProduction && !isAdminPath();

const GA_READY_TIMEOUT_MS = 5000;

function whenGaLoaded() {
  if (!GA4_MEASUREMENT_ID || !ReactGA.isInitialized) return Promise.resolve(false);
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), GA_READY_TIMEOUT_MS);
    ReactGA.gtag('get', GA4_MEASUREMENT_ID, 'client_id', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
}

function gaEvent(name, params) {
  if (!shouldTrackAnalytics()) return false;
  ReactGA.event(name, params);
  return true;
}

function onceFlag(namespace) {
  const storageKey = (key) => `${namespace}${key}`;
  return {
    seen(key) {
      if (typeof window === 'undefined' || !key) return false;
      try {
        return window.localStorage.getItem(storageKey(key)) === '1';
      } catch {
        return false;
      }
    },
    mark(key) {
      if (typeof window === 'undefined' || !key) return;
      try {
        window.localStorage.setItem(storageKey(key), '1');
      } catch {}
    },
  };
}

const commissionOnce = onceFlag('ga4:commission:');

export async function trackCommissionEvent({
  currency,
  value,
  transactionId,
  dedupeKey = transactionId,
  rate = COMMISSION_RATE,
}) {
  if (!shouldTrackAnalytics() || !dedupeKey) return;
  if (!Number.isFinite(rate) || rate <= 0 || rate > 1) return;
  const gross = Number(value);
  if (!Number.isFinite(gross) || gross <= 0) return;
  if (commissionOnce.seen(dedupeKey)) return;

  initializeGA();
  if (!(await whenGaLoaded())) return;

  gaEvent('commission', {
    transaction_id: transactionId,
    value: parseFloat((gross * rate).toFixed(2)),
    currency,
  });

  commissionOnce.mark(dedupeKey);
}

function buildItem(
  plan,
  { journeyType, regionName, days, totalTravellers = 1, index = 0 },
) {
  const id = plan.scheme_id ?? plan.id;
  const price = plan.pricePerDay
    ? parseFloat((plan.pricePerDay * days).toFixed(2))
    : parseFloat(plan.premium ?? 0);
  return {
    item_id: id,
    item_name: plan.name,
    item_category: journeyType,
    item_category2: regionName ?? undefined,
    price,
    quantity: totalTravellers,
    index,
  };
}

export function initializeGA() {
  if (ReactGA.isInitialized || !GA4_MEASUREMENT_ID || !shouldTrackAnalytics()) return;
  ReactGA.initialize(GA4_MEASUREMENT_ID);
}

export function trackLimoFormSubmission({ tripType, pickup, dropoff, pickupDate, pickupTime, hoursBooked }) {
  gaEvent('limo_form_submission', { tripType, pickup, dropoff, pickupDate, pickupTime, hoursBooked });
}

export function trackVehicleSelection({ id, brand, model }) {
  gaEvent('vehicle_selected', { vehicleId: id, brand, model });
}

export function trackBookingDetailsEntered({ tripType, isAirportTransfer, hasNotes }) {
  gaEvent('booking_details_entered', { tripType, isAirportTransfer, hasNotes });
}

export function trackFlightSearch({
  type,
  from,
  to,
  departureDate,
  returnDate,
  quantity,
}) {
  gaEvent('flight_search', {
    type,
    from,
    to,
    departureDate,
    returnDate: returnDate || null,
    passengers: quantity.adults + quantity.children,
  });
}

export function trackSelectFlight({ tripType, carrierCode, flightNumber, ticketValidity, price, index = 0 }) {
  gaEvent('select_item', {
    item_list_id: 'flight_results',
    item_list_name: 'Flight Results',
    items: [
      {
        item_id: [carrierCode, flightNumber].filter(Boolean).join('') || 'flight',
        item_name: `${tripType} flight reservation`,
        item_category: ticketValidity,
        price,
        quantity: 1,
        index,
      },
    ],
  });
}

export function trackAddToCart({ tripType, ticketValidity, price, passengers, currency }) {
  gaEvent('add_to_cart', {
    currency,
    value: parseFloat(((price || 0) * (passengers || 1)).toFixed(2)),
    items: [
      {
        item_name: `${tripType} flight reservation`,
        item_category: ticketValidity,
        price,
        quantity: passengers || 1,
      },
    ],
  });
}

export function trackVisaLeadOpen({ visaSlug, packageRequested, source }) {
  gaEvent('lead_form_open', {
    visa_slug: visaSlug || 'unknown',
    package: packageRequested || 'undecided',
    lead_source: source || 'unknown',
  });
}

export function trackVisaLeadSubmit({ visaSlug, packageRequested, applicantCount, source }) {
  gaEvent('generate_lead', {
    visa_slug: visaSlug || 'unknown',
    package: packageRequested || 'undecided',
    applicant_count: applicantCount || 1,
    lead_source: source || 'unknown',
  });
}

export function trackQuoteStarted({
  journeyType,
  startDate,
  endDate,
  region,
  adults,
  children,
  seniors,
}) {
  gaEvent('quote_started', {
    journey_type: journeyType,
    start_date: startDate,
    end_date: endDate,
    region,
    adults,
    children,
    seniors,
  });
}

export function trackViewItemList({
  plans,
  journeyType,
  region,
  days,
  totalTravellers,
}) {
  if (!shouldTrackAnalytics()) return;

  gaEvent('view_item_list', {
    item_list_id: 'quote_results',
    item_list_name: 'Quote Results',
    items: plans.map((plan, index) =>
      buildItem(plan, {
        journeyType,
        regionName: region?.name,
        days,
        totalTravellers,
        index,
      }),
    ),
  });
}

export function trackSelectItem({
  plan,
  journeyType,
  region,
  days,
  totalTravellers,
  index = 0,
}) {
  if (!shouldTrackAnalytics()) return;

  gaEvent('select_item', {
    item_list_id: 'quote_results',
    item_list_name: 'Quote Results',
    items: [
      buildItem(plan, {
        journeyType,
        regionName: region?.name,
        days,
        totalTravellers,
        index,
      }),
    ],
  });
}

export function trackBeginCheckout({
  plan,
  total,
  value,
  currency,
  journeyType,
  region,
  days,
  totalTravellers,
  items,
}) {
  if (!shouldTrackAnalytics()) return;

  const finalItems = items ?? (plan
    ? [buildItem(plan, { journeyType, regionName: region?.name, days, totalTravellers })]
    : []);

  gaEvent('begin_checkout', {
    currency,
    value: parseFloat(value ?? total ?? 0),
    items: finalItems,
  });
}

function itineraryItem({ value, currency } = {}) {
  return {
    item_id: 'travel_itinerary',
    item_name: 'Travel Itinerary',
    item_category: 'Visa Document',
    price: parseFloat(value),
    quantity: 1,
    currency,
  };
}

export function trackItineraryGenerate({ purpose, visaCountry, fromCountry, travellers, segmentCount } = {}) {
  gaEvent('itinerary_generate', {
    purpose,
    visa_country: visaCountry,
    from_country: fromCountry,
    travellers,
    segment_count: segmentCount,
  });
}

export function trackItineraryViewItem({ value, currency } = {}) {
  gaEvent('view_item', {
    currency,
    value: parseFloat(value),
    items: [itineraryItem({ value, currency })],
  });
}

export function trackItineraryBeginCheckout({ value, currency } = {}) {
  gaEvent('begin_checkout', {
    currency,
    value: parseFloat(value),
    items: [itineraryItem({ value, currency })],
  });
}
