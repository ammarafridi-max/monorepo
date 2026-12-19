import { createAdsSample } from "./adsSample";

const SETTINGS_OPTIONS = {
  conversionGoals: [
    {
      value: "lead_form",
      label: "Someone sends the visa lead form",
      short: "Lead form",
    },
    {
      value: "whatsapp",
      label: "Someone starts a WhatsApp chat",
      short: "WhatsApp chat",
    },
    { value: "call", label: "Someone calls from the ad", short: "Phone call" },
  ],
  countries: [
    "United Arab Emirates",
    "Saudi Arabia",
    "Qatar",
    "Oman",
    "Kuwait",
    "Bahrain",
  ],
  languages: ["English", "Arabic"],
};

const DEFAULT_SETTINGS = {
  conversionGoal: "lead_form",
  countries: ["United Arab Emirates"],
  languages: ["English"],
  bidding: "conversions",
  targetCps: null,
  searchPartners: false,
  endDate: null,
};

const CAMPAIGNS = [
  {
    id: "schengen-uae",
    name: "Schengen visa UAE",
    status: "active",
    dailyBudget: 150,
    startedDaysAgo: 200,
    simulatedCps: 95,
  },
  {
    id: "uk-uae",
    name: "UK visa UAE",
    status: "active",
    dailyBudget: 120,
    startedDaysAgo: 120,
    simulatedCps: 118,
  },
  {
    id: "us-uae",
    name: "US visa UAE",
    status: "active",
    dailyBudget: 60,
    startedDaysAgo: 75,
    simulatedCps: 100,
  },
];

export const loadGoogleAdsSample = createAdsSample({
  campaigns: CAMPAIGNS,
  defaultSettings: DEFAULT_SETTINGS,
  settingsOptions: SETTINGS_OPTIONS,
});

export const NEW_CAMPAIGN_OPTIONS = {
  objectives: [
    {
      value: "leads",
      label: "Leads",
      body: "People send an enquiry or message you",
    },
    { value: "sales", label: "Sales", body: "People pay on the website" },
    {
      value: "traffic",
      label: "Website visits",
      body: "People land on the page",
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
  languages: ["English", "Arabic", "Hindi", "Urdu", "Tagalog", "French"],
};

export const NEW_CAMPAIGN_DEFAULTS = {
  countries: [],
  languages: ["English"],
  ad: {
    landingPage: "https://www.visawadi.com/uae/visa/",
    businessName: "VisaWadi",
    logo: "/brand-mark.png",
  },
};

const SAMPLE_AD_COPY = {
  headlines: [
    "Visa Help for UAE Residents",
    "We Prepare Your Full File",
    "Appointment Help Included",
    "Every Document Checked",
    "Talk to Us on WhatsApp",
    "Clear Price, No Surprises",
    "Apply With Less Stress",
    "Track It to a Decision",
  ],
  descriptions: [
    "We check every document against embassy rules and book your appointment for you.",
    "Living in the UAE? We prepare your visa file and track it until the decision.",
    "Tell us your trip dates. We handle the paperwork and the embassy appointment.",
    "Chat with us on WhatsApp and get a clear list of what you need today.",
  ],
  sitelinks: [
    { text: "Visa prices", path: "#price" },
    { text: "Documents you need", path: "#documents" },
    { text: "How it works", path: "#how-it-works" },
    { text: "Common questions", path: "#faq" },
  ],
};

export function generateSampleAdCopy({
  field,
  landingPage,
  existing,
  maxLength,
}) {
  const taken = new Set(existing.map((x) => x.toLowerCase()));
  const pick = SAMPLE_AD_COPY[field].find((item) => {
    const text = typeof item === "string" ? item : item.text;
    return !taken.has(text.toLowerCase()) && text.length <= maxLength;
  });
  if (!pick) return null;
  if (typeof pick === "string") return pick;
  const base = landingPage.trim().replace(/#.*$/, "");
  return { text: pick.text, url: base ? `${base}${pick.path}` : "" };
}
