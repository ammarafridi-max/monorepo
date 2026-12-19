
const DUMMY_TICKET_URL = 'https://www.dummyticket365.com';

const VISA_BY_SLUG_TOKEN = [
  { tokens: ['france'], href: '/uae/visa/france-visa', label: 'France visa', price: 'From AED 299' },
  { tokens: ['germany'], href: '/uae/visa/germany-visa', label: 'Germany visa', price: 'From AED 299' },
  { tokens: ['italy'], href: '/uae/visa/italy-visa', label: 'Italy visa', price: 'From AED 299' },
  { tokens: ['spain'], href: '/uae/visa/spain-visa', label: 'Spain visa', price: 'From AED 299' },
  { tokens: ['greece'], href: '/uae/visa/greece-visa', label: 'Greece visa', price: 'From AED 299' },
  { tokens: ['switzerland', 'swiss'], href: '/uae/visa/switzerland-visa', label: 'Switzerland visa', price: 'From AED 299' },
  { tokens: ['netherlands', 'dutch', 'amsterdam'], href: '/uae/visa/netherlands-visa', label: 'Netherlands visa', price: 'From AED 299' },
  { tokens: ['austria', 'vienna'], href: '/uae/visa/austria-visa', label: 'Austria visa', price: 'From AED 299' },
  { tokens: ['czech', 'prague'], href: '/uae/visa/czech-republic-visa', label: 'Czech Republic visa', price: 'From AED 299' },
  { tokens: ['portugal', 'lisbon'], href: '/uae/visa/portugal-visa', label: 'Portugal visa', price: 'From AED 299' },
  { tokens: ['saudi', 'umrah'], href: '/uae/visa/saudi-arabia', label: 'Saudi visa', price: 'AED 700' },
  { tokens: ['uk-visa', 'united-kingdom', 'uk-standard', 'uk-visitor', 'long-stay-uk'], href: '/uae/visa/united-kingdom', label: 'UK visa', price: 'From AED 699' },
  { tokens: ['usa', 'us-visa', 'us-tourist', 'b1b2', 'b1-b2', 'ds-160'], href: '/uae/visa/usa', label: 'US visa', price: 'From AED 799' },
  { tokens: ['canada', 'ircc'], href: '/uae/visa/canada', label: 'Canada visa', price: 'From AED 699' },
  { tokens: ['schengen'], href: '/uae/visa/schengen', label: 'Schengen visa', price: 'From AED 299' },
];

function resolveVisa(blog) {
  const slug = String(blog?.slug || '').toLowerCase();
  const match = VISA_BY_SLUG_TOKEN.find((entry) =>
    entry.tokens.some((token) => slug.includes(token)),
  );

  return match
    ? {
        href: match.href,
        eyebrow: match.label,
        price: match.price,
        note: 'Document review, file preparation and appointment booking, tracked until a decision.',
      }
    : {
        href: '/uae',
        eyebrow: 'Visa assistance',
        price: 'From AED 299',
        note: 'Every document checked against current embassy requirements before you submit.',
      };
}

function isOnwardTravelPost(blog) {
  const tags = blog?.tags || [];
  const names = tags.map((t) => t?.name || t);
  const slug = String(blog?.slug || '').toLowerCase();
  return (
    names.includes('Dummy Ticket') ||
    names.includes('Flight Itinerary') ||
    slug.includes('dummy-ticket') ||
    slug.includes('pnr') ||
    slug.includes('onward') ||
    slug.includes('real-ticket')
  );
}

export function getBlogOffers(blog) {
  const visa = resolveVisa(blog);

  const offers = [
    {
      id: 'visa',
      tone: 'brand',
      eyebrow: visa.eyebrow,
      price: visa.price,
      note: visa.note,
      href: visa.href,
      cta: 'Get free consultation',
    },
  ];

  if (isOnwardTravelPost(blog)) {
    offers.push({
      id: 'onward-travel',
      tone: 'plain',
      eyebrow: 'Proof of onward travel',
      note: 'A real flight reservation with a verifiable PNR, without buying a ticket.',
      href: DUMMY_TICKET_URL,
      cta: 'Dummy Ticket 365',
      external: true,
    });
  }

  return offers;
}

export function getBlogInlineOffer(blog) {
  if (isOnwardTravelPost(blog)) {
    return {
      headline: 'Need proof of onward travel?',
      note: 'A real PNR you can show the embassy, without buying a ticket you might not use.',
      href: DUMMY_TICKET_URL,
      cta: 'Get one',
      external: true,
    };
  }

  const visa = resolveVisa(blog);
  return {
    headline: 'Want someone to check your file first?',
    note: 'We review every document against current embassy requirements and flag what causes refusals.',
    href: visa.href,
    cta: 'Get free consultation',
  };
}
