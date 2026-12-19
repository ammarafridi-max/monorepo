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
