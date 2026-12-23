export const AED_PER_USD = 3.6725;

export const USD_PER_UNIT = {
  USD: 1,
  AED: 1 / AED_PER_USD,
  EUR: 1.08,
  GBP: 1.27,
  SAR: 1 / 3.75,
};

export const BRANDS = [
  { key: 'airportrides', name: 'Airport Rides', backend: 'airportrides-backend' },
  { key: 'dt365', name: 'DT365', backend: 'dt365-backend', paypalTickets: true },
  { key: 'emirateslimo', name: 'Emirates Limo', backend: 'emirateslimo-backend' },
  { key: 'mdt', name: 'MDT', backend: 'mdt-backend', insurance: true },
  { key: 'thedt', name: 'The Dummy Ticket', backend: 'thedt-backend', insurance: true },
  { key: 'travelr', name: 'Travelr', backend: 'travelr-backend', insurance: true },
  { key: 'travl', name: 'Travl', backend: 'travl-backend', insurance: true },
  { key: 'visawadi', name: 'VisaWadi', backend: 'visawadi-backend', insurance: true },
  { key: 'picturesk', name: 'Picturesk', backend: null, stripeEnv: 'PICTURESK_STRIPE_SECRET_KEY' },
];

export const INSURANCE_COMMISSION_RATE = 0.3;

export const FLY = {
  usdPerMonthIad: {
    'shared:1:256': 1.94,
    'shared:1:512': 3.69,
    'shared:1:1024': 6.7,
    'shared:1:2048': 12.71,
  },
  regionMultiplier: { iad: 1, fra: 7.73 / 6.7 },
  otherApps: ['maria-blog', 'ammarafridi'],
};

export const AIRLABS_USD_BY_TYPE = { free: 0, developer: 49, business: 99 };

export const BREVO_USD_BY_COMPANY = {};

export const CLOUDINARY_USD_BY_PLAN = { Free: 0 };

export const MANUAL_COSTS = [
  { vendor: 'MongoDB Atlas', usd: null, brands: ['airportrides', 'dt365', 'emirateslimo', 'mdt', 'thedt', 'travelr', 'travl', 'visawadi'] },
  { vendor: 'MongoDB (Picturesk)', usd: null, brands: ['picturesk'] },
  { vendor: 'Recraft', usd: null, brands: ['travl', 'visawadi'] },
  { vendor: 'OpenAI API', usd: null, brands: ['emirateslimo'] },
  { vendor: 'Google Cloud (Maps)', usd: 0, brands: ['airportrides', 'emirateslimo'] },
  { vendor: 'Replicate', usd: null, brands: ['picturesk'] },
  { vendor: 'Redis', usd: null, brands: ['picturesk'] },
  { vendor: 'Cloudflare R2', usd: null, brands: ['picturesk'] },
  { vendor: 'Sentry', usd: null, brands: ['picturesk'] },
  { vendor: 'Brevo (Picturesk)', usd: null, brands: ['picturesk'] },
];
