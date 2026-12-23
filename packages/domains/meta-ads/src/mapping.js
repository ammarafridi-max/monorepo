import { currencyDecimals } from '@travel-suite/utils';

export const GOALS = [
  { value: 'leads', objective: 'OUTCOME_LEADS', label: 'Leads', short: 'Leads' },
  { value: 'sales', objective: 'OUTCOME_SALES', label: 'Sales', short: 'Sales' },
  { value: 'traffic', objective: 'OUTCOME_TRAFFIC', label: 'Traffic', short: 'Traffic' },
  { value: 'messages', objective: 'OUTCOME_ENGAGEMENT', label: 'Messages', short: 'Messages' },
];

export const CALLS_TO_ACTION = {
  learn_more: 'LEARN_MORE',
  apply_now: 'APPLY_NOW',
  contact_us: 'CONTACT_US',
  get_quote: 'GET_QUOTE',
  sign_up: 'SIGN_UP',
  whatsapp_message: 'WHATSAPP_MESSAGE',
};

export const WHATSAPP_LINK = 'https://api.whatsapp.com/send';
export const URL_TAGS = 'utm_source=facebook&utm_medium=paid&utm_campaign={{campaign.id}}&utm_content={{ad.id}}';

const RESULT_ACTIONS = {
  OUTCOME_LEADS: [['lead', 'offsite_conversion.fb_pixel_lead'], ['onsite_conversion.messaging_conversation_started_7d']],
  OUTCOME_SALES: [['purchase', 'offsite_conversion.fb_pixel_purchase']],
  OUTCOME_TRAFFIC: [['landing_page_view', 'link_click']],
  OUTCOME_ENGAGEMENT: [['onsite_conversion.messaging_conversation_started_7d']],
};

const FEED_PLACEMENTS = {
  publisher_platforms: ['facebook', 'instagram'],
  facebook_positions: ['feed'],
  instagram_positions: ['stream'],
};
const PLACEMENT_KEYS = ['publisher_platforms', 'facebook_positions', 'instagram_positions', 'messenger_positions', 'audience_network_positions'];

const NOT_COUNTRIES = new Set(['EU', 'EZ', 'UN', 'ZZ', 'XA', 'XB', 'QO']);
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
const COUNTRY_NAME_BY_CODE = new Map();
for (let a = 65; a <= 90; a++) {
  for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b);
    if (NOT_COUNTRIES.has(code)) continue;
    let name;
    try { name = regionNames.of(code); } catch { continue; }
    if (name && name !== code) COUNTRY_NAME_BY_CODE.set(code, name);
  }
}
const COUNTRY_CODE_BY_NAME = new Map([...COUNTRY_NAME_BY_CODE].map(([code, name]) => [name.toLowerCase(), code]));
COUNTRY_CODE_BY_NAME.set('turkey', 'TR');

export const countryName = (code) => COUNTRY_NAME_BY_CODE.get(code) ?? code;
export const countryCode = (name) => COUNTRY_CODE_BY_NAME.get(String(name).trim().toLowerCase()) ?? null;

export const goalFor = (objective) => GOALS.find((g) => g.objective === objective)?.value ?? null;
export const objectiveFor = (goal) => GOALS.find((g) => g.value === goal)?.objective ?? null;

export const toMinor = (amount, currency) => Math.round(Number(amount) * 10 ** currencyDecimals(currency));
export const fromMinor = (minor, currency) =>
  minor == null || minor === '' ? null : Number(minor) / 10 ** currencyDecimals(currency);

export function platformResults(objective, actions = []) {
  const valueOf = (type) => {
    const row = actions.find((a) => a.action_type === type);
    return row ? Number(row.value) || 0 : null;
  };
  return (RESULT_ACTIONS[objective] ?? []).reduce((sum, preferred) => {
    for (const type of preferred) {
      const value = valueOf(type);
      if (value != null) return sum + value;
    }
    return sum;
  }, 0);
}

export function datePartsIn(timeZone, date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function zonedMidnightUtc(dateStr, timeZone) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  const shown = new Date(new Date(guess).toLocaleString('en-US', { timeZone }));
  const asUtc = new Date(new Date(guess).toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess - (shown - asUtc));
}

export function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from, to) {
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
}

export function readPlacements(targeting = {}) {
  const set = (key) => [...(targeting[key] ?? [])].sort().join(',');
  const isFeeds =
    set('publisher_platforms') === 'facebook,instagram' &&
    set('facebook_positions') === 'feed' &&
    set('instagram_positions') === 'stream' &&
    !targeting.messenger_positions?.length &&
    !targeting.audience_network_positions?.length;
  return isFeeds ? 'feeds' : 'automatic';
}

export function readAdSetSettings(adSet, { currency, timeZone }) {
  const t = adSet?.targeting ?? {};
  return {
    countries: (t.geo_locations?.countries ?? []).map(countryName),
    ageMin: t.age_min ?? 18,
    ageMax: t.age_max ?? 65,
    placements: readPlacements(t),
    endDate: adSet?.end_time ? datePartsIn(timeZone, new Date(adSet.end_time)) : null,
    targetCps: fromMinor(adSet?.bid_amount, currency),
  };
}

export function targetingWith(base, { countries, ageMin, ageMax, placements }) {
  const next = { ...base };
  if (countries) next.geo_locations = { countries };
  if (ageMin != null) next.age_min = ageMin;
  if (ageMax != null) next.age_max = ageMax;
  if (placements) {
    for (const key of PLACEMENT_KEYS) delete next[key];
    if (placements === 'feeds') Object.assign(next, FEED_PLACEMENTS);
  }
  return next;
}

export function newTargeting({ countryCodes, ageMin, ageMax, placements }) {
  return targetingWith(
    { targeting_automation: { advantage_audience: 0 } },
    { countries: countryCodes, ageMin, ageMax, placements },
  );
}

export function adSetDelivery({ objective, destination, pixelId, pageId }) {
  if (objective === 'OUTCOME_ENGAGEMENT' && destination !== 'whatsapp') {
    return { problem: 'Messages campaigns can only send people to WhatsApp.' };
  }
  if (destination === 'whatsapp') {
    if (objective === 'OUTCOME_SALES') return { problem: 'Sales campaigns cannot send people to WhatsApp. Use Leads or Traffic.' };
    return {
      params: {
        destination_type: 'WHATSAPP',
        optimization_goal: 'CONVERSATIONS',
        promoted_object: { page_id: pageId },
      },
    };
  }
  if (objective === 'OUTCOME_TRAFFIC') {
    return { params: { destination_type: 'WEBSITE', optimization_goal: 'LANDING_PAGE_VIEWS' } };
  }
  if (!pixelId) return { problem: 'Set up the Meta pixel before creating a Leads or Sales campaign.' };
  return {
    params: {
      destination_type: 'WEBSITE',
      optimization_goal: 'OFFSITE_CONVERSIONS',
      promoted_object: { pixel_id: pixelId, custom_event_type: objective === 'OUTCOME_SALES' ? 'PURCHASE' : 'LEAD' },
    },
  };
}

function adFormats(media) {
  const images = media.filter((m) => m.kind === 'image');
  const videos = media.filter((m) => m.kind === 'video');
  if (images.length === 1 && !videos.length) return ['SINGLE_IMAGE'];
  if (videos.length === 1 && !images.length) return ['SINGLE_VIDEO'];
  return ['AUTOMATIC_FORMAT'];
}

export function creativeParams({ name, ad, media, pageId }) {
  const link = ad.destination === 'whatsapp' ? WHATSAPP_LINK : ad.landingPage;
  return {
    name,
    object_story_spec: { page_id: pageId },
    asset_feed_spec: {
      optimization_type: 'DEGREES_OF_FREEDOM',
      ad_formats: adFormats(media),
      ...(media.some((m) => m.kind === 'image') ? { images: media.filter((m) => m.kind === 'image').map((m) => ({ hash: m.hash })) } : {}),
      ...(media.some((m) => m.kind === 'video')
        ? { videos: media.filter((m) => m.kind === 'video').map((m) => ({ video_id: m.id, thumbnail_url: m.thumbnailUrl })) }
        : {}),
      bodies: ad.primaryTexts.map((text) => ({ text })),
      titles: ad.headlines.map((text) => ({ text })),
      ...(ad.descriptions.length ? { descriptions: ad.descriptions.map((text) => ({ text })) } : {}),
      link_urls: [{ website_url: link }],
      call_to_action_types: [ad.destination === 'whatsapp' ? 'WHATSAPP_MESSAGE' : CALLS_TO_ACTION[ad.callToAction] ?? 'LEARN_MORE'],
    },
    ...(ad.destination === 'whatsapp' ? {} : { url_tags: URL_TAGS }),
  };
}

export function bucketOwnSales(leads, { timeZone, campaigns }) {
  const idByName = new Map(campaigns.map((c) => [c.name.trim().toLowerCase(), c.id]));
  const ids = new Set(campaigns.map((c) => c.id));
  const byCampaign = new Map();
  for (const lead of leads) {
    const tag = String(lead.campaign ?? '').trim();
    const id = ids.has(tag) ? tag : idByName.get(tag.toLowerCase());
    if (!id) continue;
    const date = datePartsIn(timeZone, new Date(lead.createdAt));
    const days = byCampaign.get(id) ?? new Map();
    days.set(date, (days.get(date) ?? 0) + 1);
    byCampaign.set(id, days);
  }
  return byCampaign;
}

export function buildOverview({ account, campaigns, adSets, insights, ownSales, from, to, countryOptions = [] }) {
  const currency = account.currency;
  const timeZone = account.timezone_name;
  const firstAdSet = new Map();
  for (const adSet of adSets) if (!firstAdSet.has(adSet.campaign_id)) firstAdSet.set(adSet.campaign_id, adSet);
  const adSetBudget = new Map();
  for (const adSet of adSets) {
    if (adSet.daily_budget) adSetBudget.set(adSet.campaign_id, (adSetBudget.get(adSet.campaign_id) ?? 0) + Number(adSet.daily_budget));
  }

  const created = (c) => datePartsIn(timeZone, new Date(c.created_time));
  const visible = campaigns.filter((c) => created(c) <= to);
  const start = from ?? (visible.length ? visible.map(created).sort()[0] : to);
  const days = daysBetween(start, to);
  const objectiveById = new Map(visible.map((c) => [c.id, c.objective]));

  const dailyById = new Map(visible.map((c) => [c.id, new Map()]));
  for (const row of insights) {
    const days = dailyById.get(row.campaign_id);
    if (!days) continue;
    days.set(row.date_start, {
      spend: Number(row.spend) || 0,
      platformSales: platformResults(objectiveById.get(row.campaign_id), row.actions),
    });
  }

  const rows = visible.map((c) => {
    const insightDays = dailyById.get(c.id);
    const ownDays = ownSales.get(c.id) ?? new Map();
    const daily = days
      .filter((date) => insightDays.has(date) || ownDays.has(date))
      .map((date) => ({
        date,
        spend: insightDays.get(date)?.spend ?? 0,
        platformSales: insightDays.get(date)?.platformSales ?? 0,
        ownSales: ownDays.get(date) ?? 0,
      }));
    const total = (key) => daily.reduce((sum, d) => sum + d[key], 0);
    const settings = readAdSetSettings(firstAdSet.get(c.id), { currency, timeZone });
    return {
      id: c.id,
      name: c.name,
      status: c.status === 'ACTIVE' ? 'active' : 'paused',
      conversionGoal: goalFor(c.objective),
      dailyBudget: fromMinor(c.daily_budget ?? adSetBudget.get(c.id) ?? null, currency) ?? 0,
      budgetLevel: c.daily_budget ? 'campaign' : 'ad_set',
      bidding: c.bid_strategy === 'COST_CAP' ? 'cost_cap' : 'volume',
      ...settings,
      spend: total('spend'),
      platformSales: total('platformSales'),
      ownSales: total('ownSales'),
      daily,
    };
  });

  return {
    currency,
    timeZone,
    campaigns: rows,
    daily: days.map((date) => ({ date, spend: 0, platformSales: 0, ownSales: 0 })),
    settingsOptions: {
      conversionGoals: GOALS.map(({ value, label, short }) => ({ value, label, short })),
      goalLocked: true,
      countries: [...new Set([...countryOptions, ...rows.flatMap((r) => r.countries)])],
    },
  };
}
