export const NEW_CAMPAIGN_OPTIONS = {
  objectives: [
    { value: 'sales', label: 'Sales', body: 'People buy a policy or itinerary on the website' },
    { value: 'traffic', label: 'Website visits', body: 'People land on the page' },
  ],
  countries: ['United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Oman', 'Kuwait', 'Bahrain'],
  languages: ['English', 'Arabic'],
};

export const NEW_CAMPAIGN_DEFAULTS = {
  countries: ['United Arab Emirates'],
  languages: ['English'],
  ad: {
    landingPage: 'https://www.travl.ae/travel-insurance',
    businessName: 'Travl',
    logo: '/favicon.png',
  },
};

const SAMPLE_AD_COPY = {
  headlines: [
    'Travel Insurance From the UAE',
    'Cover That Meets Visa Rules',
    'Single Trip or Annual Cover',
    'Medical Cover Abroad',
    'Cover for the Whole Family',
    'Buy Online in Minutes',
    'Policy Sent to Your Inbox',
    'Schengen Travel Insurance',
  ],
  descriptions: [
    'Travel insurance that meets Schengen visa rules, with your policy sent by email.',
    'Single trip, annual or family cover for UAE residents. Buy online in a few minutes.',
    'Pick your dates, choose a plan and get your policy straight away.',
    'Medical cover abroad for you and your family, from one simple online form.',
  ],
  sitelinks: [
    { text: 'Schengen visa cover', path: '/schengen-visa' },
    { text: 'Single trip', path: '/single-trip' },
    { text: 'Annual multi-trip', path: '/annual-multi-trip' },
    { text: 'Family cover', path: '/family' },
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
