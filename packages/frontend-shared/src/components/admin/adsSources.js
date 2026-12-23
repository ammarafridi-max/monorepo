import { subDays, format, parseISO } from 'date-fns';
import { summariseAds } from './adsMetrics';

export function fromCampaignOverview(overview) {
  return { currency: overview.currency, ...summariseAds(overview.campaigns) };
}

export function fromOpenAIOverview(overview) {
  return {
    currency: overview.account?.currency,
    spend: overview.totals?.spend ?? 0,
    platformSales: overview.totals?.orders ?? 0,
    ownSales: overview.own?.orders ?? null,
  };
}

export function withinDays(range, days) {
  const earliest = format(subDays(parseISO(range.to), days - 1), 'yyyy-MM-dd');
  return { to: range.to, from: !range.from || range.from < earliest ? earliest : range.from };
}
