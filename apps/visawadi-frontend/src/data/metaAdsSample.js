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
    {
      value: "instant_form",
      label: "Someone fills in a Meta instant form",
      short: "Instant form",
    },
  ],
  countries: [
    "United Arab Emirates",
    "Saudi Arabia",
    "Qatar",
    "Oman",
    "Kuwait",
    "Bahrain",
  ],
};

const DEFAULT_SETTINGS = {
  conversionGoal: "lead_form",
  countries: ["United Arab Emirates"],
  ageMin: 21,
  ageMax: 55,
  bidding: "volume",
  targetCps: null,
  placements: "automatic",
  endDate: null,
};

const CAMPAIGNS = [
  {
    id: "schengen-leads",
    name: "Schengen visa leads",
    status: "active",
    dailyBudget: 100,
    startedDaysAgo: 150,
    simulatedCps: 116,
  },
  {
    id: "uk-leads",
    name: "UK visa leads",
    status: "active",
    dailyBudget: 70,
    startedDaysAgo: 60,
    simulatedCps: 125,
  },
  {
    id: "canada-leads",
    name: "Canada visa leads",
    status: "paused",
    dailyBudget: 80,
    startedDaysAgo: 110,
    pausedDaysAgo: 5,
    simulatedCps: 210,
  },
];

export const loadMetaAdsSample = createAdsSample({
  campaigns: CAMPAIGNS,
  defaultSettings: DEFAULT_SETTINGS,
  settingsOptions: SETTINGS_OPTIONS,
});
