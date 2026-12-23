import { datePartsIn, daysBetween } from '@travel-suite/utils';
import { platformResults } from './mapping.js';
import { destinationOfAdSet } from './structure.js';

const RESULT_LABELS = {
  OUTCOME_LEADS: 'Leads',
  OUTCOME_SALES: 'Purchases',
  OUTCOME_TRAFFIC: 'Page views',
  OUTCOME_ENGAGEMENT: 'Conversations',
};

const tracker = () => ({ spent: 0, results: 0, clicks: 0, impressions: 0, ownSales: 0, days: new Map() });
const dayOf = (item, date) => {
  if (!item.days.has(date)) item.days.set(date, { spend: 0, platformSales: 0, ownSales: 0 });
  return item.days.get(date);
};

function addTo(item, date, values) {
  for (const key of ['spent', 'results', 'clicks', 'impressions']) item[key] += values[key];
  const day = dayOf(item, date);
  day.spend += values.spent;
  day.platformSales += values.results;
}

function saleTo(item, date) {
  item.ownSales += 1;
  dayOf(item, date).ownSales += 1;
}

function finish(item, dates) {
  const { days, ...totals } = item;
  return {
    ...totals,
    daily: dates.map((date) => {
      const day = days.get(date);
      return {
        date,
        spend: Math.round((day?.spend ?? 0) * 100) / 100,
        platformSales: day?.platformSales ?? 0,
        ownSales: totals.ownSales == null ? null : day?.ownSales ?? 0,
      };
    }),
  };
}

export function buildPerformance({ account, campaign, adSets, ads, insights, leads, from, to }) {
  const timeZone = account.timezone_name;
  const setOfAd = new Map(ads.map((ad) => [String(ad.id), String(ad.adset_id)]));
  const campaignTotals = tracker();
  const groups = new Map(adSets.map((set) => [String(set.id), tracker()]));
  const adTotals = new Map(ads.map((ad) => [String(ad.id), tracker()]));
  const of = (map, id) => {
    if (!map.has(id)) map.set(id, tracker());
    return map.get(id);
  };

  for (const row of insights) {
    const date = row.date_start ?? to;
    const values = {
      spent: Number(row.spend) || 0,
      results: platformResults(campaign.objective, row.actions),
      clicks: Number(row.inline_link_clicks) || 0,
      impressions: Number(row.impressions) || 0,
    };
    addTo(campaignTotals, date, values);
    const adId = row.ad_id ? String(row.ad_id) : null;
    const setId = row.adset_id ? String(row.adset_id) : setOfAd.get(adId);
    if (setId) addTo(of(groups, setId), date, values);
    if (adId) addTo(of(adTotals, adId), date, values);
  }

  const campaignName = String(campaign.name ?? '').trim().toLowerCase();
  for (const lead of leads) {
    const tag = String(lead.campaign ?? '').trim();
    const adId = String(lead.content ?? '').trim();
    const setId = setOfAd.get(adId);
    if (tag !== String(campaign.id) && tag.toLowerCase() !== campaignName && !setId) continue;
    const date = datePartsIn(timeZone, new Date(lead.createdAt));
    saleTo(campaignTotals, date);
    if (!setId) continue;
    saleTo(of(groups, setId), date);
    saleTo(of(adTotals, adId), date);
  }

  for (const set of adSets) {
    if (destinationOfAdSet(set) !== 'whatsapp') continue;
    of(groups, String(set.id)).ownSales = null;
    for (const [adId, setId] of setOfAd) if (setId === String(set.id)) of(adTotals, adId).ownSales = null;
  }

  const first = [...campaignTotals.days.keys()].sort()[0];
  const dates = daysBetween(from ?? (first && first < to ? first : to), to);
  const finishAll = (map) => Object.fromEntries([...map].map(([id, item]) => [id, finish(item, dates)]));

  return {
    currency: account.currency,
    from,
    to,
    resultLabel: RESULT_LABELS[campaign.objective] ?? 'Results',
    campaign: finish(campaignTotals, dates),
    groups: finishAll(groups),
    ads: finishAll(adTotals),
  };
}
