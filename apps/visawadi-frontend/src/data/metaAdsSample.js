export const NEW_META_CAMPAIGN_OPTIONS = {
  objectives: [
    {
      value: "leads",
      label: "Leads",
      body: "People send an enquiry or message you",
    },
    { value: "sales", label: "Sales", body: "People pay on the website" },
    { value: "traffic", label: "Traffic", body: "People visit the page" },
    {
      value: "messages",
      label: "Messages",
      body: "People start a WhatsApp chat",
    },
  ],
  countries: [
    "United Arab Emirates",
    "Saudi Arabia",
    "Qatar",
    "Oman",
    "Kuwait",
    "Bahrain",
    "Pakistan",
    "India",
    "Egypt",
    "Jordan",
    "Lebanon",
    "Philippines",
    "United Kingdom",
  ],
};

export const NEW_META_CAMPAIGN_DEFAULTS = {
  group: { countries: ["United Arab Emirates"], ageMin: 21, ageMax: 55 },
  ad: {
    landingPage: "https://www.visawadi.com/uae/visa/",
    pageName: "VisaWadi",
    logo: "/brand-mark.png",
  },
};

const SAMPLE_META_COPY = {
  primaryTexts: [
    "Planning a trip from the UAE? We prepare your visa file and book your appointment.",
    "Tired of guessing which documents the embassy wants? We check every one for you.",
    "Tell us your dates. We handle the paperwork and track your visa to a decision.",
    "Visa help for UAE residents, from the first document to the final decision.",
  ],
  headlines: [
    "Visa help for UAE residents",
    "We prepare your full visa file",
    "Appointment help included",
    "Every document checked",
    "Talk to us on WhatsApp",
  ],
  descriptions: [
    "Clear price, no surprises",
    "Every document checked",
    "Appointment help included",
    "Reply in minutes",
  ],
};

export function generateSampleMetaCopy({ field, existing, maxLength }) {
  const taken = new Set(existing.map((x) => x.toLowerCase()));
  return (
    SAMPLE_META_COPY[field]?.find(
      (text) => !taken.has(text.toLowerCase()) && text.length <= maxLength,
    ) ?? null
  );
}
