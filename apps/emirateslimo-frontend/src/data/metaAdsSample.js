import { NEW_CAMPAIGN_OPTIONS } from './googleAdsSample';

export const NEW_META_CAMPAIGN_OPTIONS = {
  objectives: [
    { value: 'sales', label: 'Sales', body: 'People book and pay on the website' },
    { value: 'traffic', label: 'Traffic', body: 'People visit the page' },
  ],
  countries: NEW_CAMPAIGN_OPTIONS.countries,
};

export const NEW_META_CAMPAIGN_DEFAULTS = {
  group: { countries: ['United Arab Emirates'], ageMin: 25, ageMax: 60 },
  ad: {
    landingPage: 'https://www.emirateslimo.com',
    pageName: 'Emirates Limo',
    logo: '/favicon.png',
  },
};

const SAMPLE_META_COPY = {
  primaryTexts: [
    'Landing in Dubai? Book a chauffeur to take you straight from the airport to your hotel.',
    'Fixed price airport transfers and chauffeur rides across the UAE. Book and pay online.',
    'Need a car with a driver for the day? Hire a chauffeur by the hour, anywhere in Dubai.',
    'Dubai to Abu Dhabi in comfort. Pick your car and see the full price before you pay.',
  ],
  headlines: [
    'Dubai airport transfers',
    'Chauffeur service in Dubai',
    'Luxury cars with a driver',
    'Fixed price, paid online',
    'Hourly chauffeur hire',
  ],
  descriptions: [
    'Fixed price, paid online',
    'Book in a couple of minutes',
    'Luxury cars, fixed price',
    'Rides across the UAE',
  ],
};

export function generateSampleMetaCopy({ field, existing, maxLength }) {
  const taken = new Set(existing.map((x) => x.toLowerCase()));
  return SAMPLE_META_COPY[field]?.find((text) => !taken.has(text.toLowerCase()) && text.length <= maxLength) ?? null;
}
