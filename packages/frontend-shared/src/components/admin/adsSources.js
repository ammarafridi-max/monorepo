import { subDays, format, parseISO } from 'date-fns';
import { Megaphone } from 'lucide-react';
import { summariseAds } from './adsMetrics';
import GoogleAdsIcon from './GoogleAdsIcon';
import MetaIcon from './MetaIcon';
import { getGoogleAdsOverviewApi } from '../../services/apiGoogleAds';
import { getMetaAdsOverviewApi } from '../../services/apiMetaAds';
import { getOpenAIAdsOverviewApi } from '../../services/apiOpenAIAds';

function fromCampaignOverview(overview) {
  return { currency: overview.currency, ...summariseAds(overview.campaigns) };
}

function fromOpenAIOverview(overview) {
  return {
    currency: overview.account?.currency,
    spend: overview.totals?.spend ?? 0,
    platformSales: overview.totals?.orders ?? 0,
    ownSales: overview.own?.orders ?? null,
  };
}

function withinDays(range, days) {
  const earliest = format(subDays(parseISO(range.to), days - 1), 'yyyy-MM-dd');
  return { to: range.to, from: !range.from || range.from < earliest ? earliest : range.from };
}

export const AD_SOURCES = {
  google: {
    key: 'google',
    name: 'Google Ads',
    icon: GoogleAdsIcon,
    href: '/admin/google-ads',
    load: async (range) => fromCampaignOverview(await getGoogleAdsOverviewApi(range)),
  },
  meta: {
    key: 'meta',
    name: 'Meta Ads',
    icon: MetaIcon,
    href: '/admin/meta-ads',
    load: async (range) => fromCampaignOverview(await getMetaAdsOverviewApi(range)),
  },
  chatgpt: {
    key: 'chatgpt',
    name: 'ChatGPT Ads',
    icon: Megaphone,
    href: '/admin/chatgpt-ads',
    load: async (range) => fromOpenAIOverview(await getOpenAIAdsOverviewApi(withinDays(range, 90))),
  },
};
