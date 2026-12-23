import { datePartsIn, daysBetween } from '@travel-suite/utils';
import { fromMicros, readBidding } from './mapping.js';

const tracker = (ownSales = 0) => ({ spent: 0, results: 0, clicks: 0, impressions: 0, ownSales, days: new Map() });
const dayOf = (item, date) => {
  if (!item.days.has(date)) item.days.set(date, { spend: 0, platformSales: 0, ownSales: 0 });
  return item.days.get(date);
};

function valuesOf(row, byClicks) {
  const clicks = Number(row.metrics?.clicks) || 0;
  return {
    spent: fromMicros(row.metrics?.costMicros) ?? 0,
    results: byClicks ? clicks : Number(row.metrics?.conversions) || 0,
    clicks,
    impressions: Number(row.metrics?.impressions) || 0,
  };
}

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
        platformSales: Math.round((day?.platformSales ?? 0) * 100) / 100,
        ownSales: totals.ownSales == null ? null : day?.ownSales ?? 0,
      };
    }),
  };
}

export function buildPerformance({ customer, campaignRow, groupRows, adRows, leads, clicks, from, to }) {
  const id = String(campaignRow.campaign.id);
  const byClicks = readBidding(campaignRow.campaign).bidding === 'clicks';
  const campaignTotals = tracker();
  const groups = new Map();
  const ads = new Map();
  const of = (map, key, ownSales) => {
    if (!map.has(key)) map.set(key, tracker(ownSales));
    return map.get(key);
  };

  for (const row of groupRows) {
    const date = row.segments?.date ?? to;
    const values = valuesOf(row, byClicks);
    addTo(campaignTotals, date, values);
    addTo(of(groups, String(row.adGroup.id)), date, values);
  }
  for (const row of adRows) addTo(of(ads, String(row.adGroupAd.ad.id), null), row.segments?.date ?? to, valuesOf(row, byClicks));

  const name = String(campaignRow.campaign.name ?? '').trim().toLowerCase();
  for (const lead of leads) {
    const tag = String(lead.campaign ?? '').trim();
    const click = lead.gclid ? clicks.get(lead.gclid) : null;
    const ours = tag === id || (tag && tag.toLowerCase() === name) || click?.campaignId === id;
    if (!ours) continue;
    const date = datePartsIn(customer.timeZone, new Date(lead.createdAt));
    saleTo(campaignTotals, date);
    if (click?.campaignId === id && click.adGroupId) saleTo(of(groups, click.adGroupId), date);
  }

  const first = [...campaignTotals.days.keys()].sort()[0];
  const dates = daysBetween(from ?? (first && first < to ? first : to), to);
  const finishAll = (map) => Object.fromEntries([...map].map(([key, item]) => [key, finish(item, dates)]));

  return {
    currency: customer.currencyCode,
    from,
    to,
    resultLabel: byClicks ? 'Clicks' : 'Conversions',
    campaign: finish(campaignTotals, dates),
    groups: finishAll(groups),
    ads: finishAll(ads),
  };
}
