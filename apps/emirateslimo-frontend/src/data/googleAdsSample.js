export const NEW_CAMPAIGN_OPTIONS = {
  objectives: [
    { value: 'sales', label: 'Sales', body: 'People book and pay on the website' },
    { value: 'traffic', label: 'Website visits', body: 'People land on the page' },
  ],
  countries: ['United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Oman', 'Kuwait', 'Bahrain', 'United Kingdom'],
  languages: ['English', 'Arabic'],
};

export const NEW_CAMPAIGN_DEFAULTS = {
  countries: ['United Arab Emirates'],
  languages: ['English'],
  ad: {
    landingPage: 'https://www.emirateslimo.com',
    businessName: 'Emirates Limo',
    logo: '/favicon.png',
  },
};

const SAMPLE_AD_COPY = {
  headlines: [
    'Dubai Airport Transfers',
    'Chauffeur Service in Dubai',
    'Luxury Cars With a Driver',
    'Fixed Price, Paid Online',
    'Dubai to Abu Dhabi Rides',
    'Hourly Chauffeur Hire',
    'Book Your Ride in Minutes',
    'See the Price Before You Pay',
  ],
  descriptions: [
    'Book a chauffeur for your Dubai airport transfer. Fixed price, paid online.',
    'Business trip or night out? Hire a luxury car with a driver by the hour.',
    'Pick your car, enter your route and see the full price before you pay.',
    'Rides between Dubai, Abu Dhabi and the airports, booked in a couple of minutes.',
  ],
  sitelinks: [
    { text: 'Airport transfers', path: '/dubai-airport-transfer' },
    { text: 'Chauffeur service', path: '/chauffeur-service' },
    { text: 'Hourly hire', path: '/hourly-chauffeur' },
    { text: 'Our fleet', path: '/fleet' },
  ],
};

export function generateSampleAdCopy({ field, landingPage, existing, maxLength }) {
  const taken = new Set(existing.map((x) => x.toLowerCase()));
  const pick = SAMPLE_AD_COPY[field].find((item) => {
    const text = typeof item === 'string' ? item : item.text;
    return !taken.has(text.toLowerCase()) && text.length <= maxLength;
  });
  if (!pick) return null;
  if (typeof pick === 'string') return pick;
  const base = landingPage.trim().replace(/#.*$/, '').replace(/\/$/, '');
  return { text: pick.text, url: base ? `${base}${pick.path}` : '' };
}
