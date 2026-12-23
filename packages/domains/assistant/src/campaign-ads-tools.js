import { AppError, addDays } from '@travel-suite/utils';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 365;
const DEFAULT_RANGE_DAYS = 30;
const REVIEW_CAMPAIGN_LIMIT = 15;
const TERM_LIMIT = { default: 50, max: 200 };

const PLATFORM_LABELS = { meta: 'Meta Ads', google: 'Google Ads' };

export const META_TOOLS = ['meta_overview', 'meta_campaign', 'meta_review_issues'];
export const GOOGLE_TOOLS = [
  'google_overview',
  'google_campaign',
  'google_review_issues',
  'google_search_terms',
  'google_keywords',
  'google_negatives',
  'google_billing',
];

const rangeProperties = {
  from: { type: 'string', description: 'First day, YYYY-MM-DD. Defaults to 29 days before "to".' },
  to: { type: 'string', description: 'Last day, YYYY-MM-DD, inclusive. Defaults to today.' },
};

const campaignProperties = {
  campaignId: { type: 'string', description: 'The campaign id from the overview' },
  ...rangeProperties,
};

export function readRange(input, today = new Date().toISOString().slice(0, 10)) {
  const to = DAY.test(input?.to ?? '') && input.to <= today ? input.to : today;
  const earliest = addDays(to, -(MAX_RANGE_DAYS - 1));
  const requested = DAY.test(input?.from ?? '') && input.from <= to ? input.from : addDays(to, -(DEFAULT_RANGE_DAYS - 1));
  return { from: requested < earliest ? earliest : requested, to };
}

function requireCampaignId(value) {
  const id = String(value ?? '').trim();
  if (!/^\d{1,20}$/.test(id)) throw new AppError('campaignId must be the numeric campaign id from the overview', 400);
  return id;
}

const withoutDaily = ({ daily, ...rest }) => rest;
const perSale = (spend, sales) => (sales ? Math.round((spend / sales) * 100) / 100 : null);

function summariseOverview(platform, overview) {
  const campaigns = overview.campaigns.map((campaign) => ({
    ...withoutDaily(campaign),
    costPerPlatformSale: perSale(campaign.spend, campaign.platformSales),
    costPerOwnSale: perSale(campaign.spend, campaign.ownSales),
  }));
  const sum = (key) => Math.round(campaigns.reduce((total, c) => total + (Number(c[key]) || 0), 0) * 100) / 100;
  return {
    source: `${platform}-ads`,
    currency: overview.currency,
    from: overview.from,
    to: overview.to,
    totals: { spend: sum('spend'), platformSales: sum('platformSales'), ownSales: sum('ownSales') },
    campaigns,
  };
}

const adCopy = (ad) => ({
  ...(ad.headlines && { headlines: ad.headlines }),
  ...(ad.primaryTexts && { primaryTexts: ad.primaryTexts }),
  ...(ad.descriptions && { descriptions: ad.descriptions }),
  ...(ad.landingPage && { landingPage: ad.landingPage }),
  ...(ad.destination && { destination: ad.destination }),
  ...(ad.sitelinks?.length && { sitelinks: ad.sitelinks.map(({ text, url }) => ({ text, url })) }),
});

function summariseCampaign(platform, structure, performance, byDay) {
  const groups = structure.adSets ?? structure.adGroups ?? [];
  const totalsOf = (map, id) => (map?.[id] ? withoutDaily(map[id]) : null);
  return {
    source: `${platform}-ads`,
    currency: performance.currency,
    from: performance.from,
    to: performance.to,
    resultLabel: performance.resultLabel,
    campaign: {
      id: structure.id,
      name: structure.name,
      status: structure.status,
      objective: structure.objective,
      dailyBudget: structure.dailyBudget,
      ...(structure.countries && { countries: structure.countries }),
      ...(structure.languages && { languages: structure.languages }),
      ...withoutDaily(performance.campaign),
      ...(byDay && { daily: performance.campaign.daily }),
    },
    [platform === 'meta' ? 'adSets' : 'adGroups']: groups.map((group) => ({
      id: group.id,
      name: group.name,
      status: group.status,
      ...(group.destination && { destination: group.destination }),
      ...(group.countries && { countries: group.countries }),
      ...(group.keywords && { keywords: group.keywords }),
      results: totalsOf(performance.groups, group.id),
      ads: group.ads.map((ad) => ({
        id: ad.id,
        ...(ad.name && { name: ad.name }),
        status: ad.status,
        review: ad.review,
        results: totalsOf(performance.ads, ad.id),
        ...adCopy(ad),
      })),
    })),
  };
}

async function reviewIssues(platform, service) {
  const overview = await service.getOverview(readRange({}));
  const campaigns = overview.campaigns.slice(0, REVIEW_CAMPAIGN_LIMIT);
  const structures = await Promise.all(campaigns.map((campaign) => service.getStructure(campaign.id)));
  const issues = structures.flatMap((structure) =>
    (structure.adSets ?? structure.adGroups ?? []).flatMap((group) =>
      group.ads
        .filter((ad) => ad.review === 'rejected' || ad.review === 'in_review')
        .map((ad) => ({
          campaignId: structure.id,
          campaignName: structure.name,
          groupId: group.id,
          groupName: group.name,
          adId: ad.id,
          ...(ad.name && { adName: ad.name }),
          review: ad.review,
          ...adCopy(ad),
        })),
    ),
  );
  return {
    source: `${platform}-ads`,
    checkedCampaigns: campaigns.length,
    ...(overview.campaigns.length > campaigns.length && {
      note: `Only the first ${campaigns.length} of ${overview.campaigns.length} campaigns were checked.`,
    }),
    rejected: issues.filter((issue) => issue.review === 'rejected'),
    inReview: issues.filter((issue) => issue.review === 'in_review'),
  };
}

export function buildCampaignAdsToolDefinitions({ meta, google }) {
  const overview = (platform) => ({
    name: `${platform}_overview`,
    description: `Every ${PLATFORM_LABELS[platform]} campaign over a date range: status, daily budget, spend, the sales ${PLATFORM_LABELS[platform]} reports (platformSales), the sales in our own records (ownSales), and the cost per sale on each. Start here.`,
    input_schema: { type: 'object', properties: rangeProperties },
  });
  const campaign = (platform, groupWord) => ({
    name: `${platform}_campaign`,
    description: `One ${PLATFORM_LABELS[platform]} campaign broken down by ${groupWord} and ad: each one's status, review state, ad wording and its own spend, results and our sales over the range. Set byDay for the campaign's day-by-day numbers.`,
    input_schema: {
      type: 'object',
      properties: { ...campaignProperties, byDay: { type: 'boolean', description: 'Include the campaign day by day' } },
      required: ['campaignId'],
    },
  });
  const review = (platform) => ({
    name: `${platform}_review_issues`,
    description: `Every ${PLATFORM_LABELS[platform]} ad that is rejected or still in review, with its campaign, group and wording.`,
    input_schema: { type: 'object', properties: {} },
  });

  return [
    ...(meta ? [overview('meta'), campaign('meta', 'ad set'), review('meta')] : []),
    ...(google
      ? [
          overview('google'),
          campaign('google', 'ad group'),
          review('google'),
          {
            name: 'google_search_terms',
            description:
              'What people actually typed into Google before a campaign showed an ad, with clicks, spend and conversions, sorted by spend. Use it to find wasted spend and words worth adding as keywords. status says if a term is already a keyword ("added") or excluded.',
            input_schema: {
              type: 'object',
              properties: {
                ...campaignProperties,
                withoutConversions: { type: 'boolean', description: 'Only terms that spent money and converted nothing' },
                limit: { type: 'integer', description: `Rows to return, max ${TERM_LIMIT.max}, default ${TERM_LIMIT.default}` },
              },
              required: ['campaignId'],
            },
          },
          {
            name: 'google_keywords',
            description: "A campaign's keywords with match type, quality score, clicks, spend and conversions over the range.",
            input_schema: { type: 'object', properties: campaignProperties, required: ['campaignId'] },
          },
          {
            name: 'google_negatives',
            description: 'Every negative keyword list with its keywords and the campaigns it applies to, plus the negatives set on each campaign directly.',
            input_schema: { type: 'object', properties: {} },
          },
          {
            name: 'google_billing',
            description: 'Google Ads billing: spend this month and last month, the payment setup, account budgets, and recent invoices when the account is on monthly invoicing.',
            input_schema: { type: 'object', properties: {} },
          },
        ]
      : []),
  ];
}

function platformOf(name) {
  if (META_TOOLS.includes(name)) return 'meta';
  if (GOOGLE_TOOLS.includes(name)) return 'google';
  return null;
}

export const isCampaignAdsTool = (name) => platformOf(name) !== null;
export const campaignAdsSource = (name) => (isCampaignAdsTool(name) ? `${platformOf(name)}-ads` : null);

export async function executeCampaignAdsRead({ name, input, meta, google }) {
  const platform = platformOf(name);
  const ads = platform === 'meta' ? meta : google;
  if (!ads) throw new AppError(`${PLATFORM_LABELS[platform] ?? 'That ad platform'} is not connected to this assistant`, 400);
  const { service, account } = ads;
  const source = `${platform}-ads`;

  if (name === `${platform}_overview`) {
    const result = summariseOverview(platform, await service.getOverview(readRange(input)));
    return { result, rowCount: result.campaigns.length };
  }

  if (name === `${platform}_campaign`) {
    const id = requireCampaignId(input?.campaignId);
    const [structure, performance] = await Promise.all([service.getStructure(id), service.getPerformance(id, readRange(input))]);
    const result = summariseCampaign(platform, structure, performance, Boolean(input?.byDay));
    return { result, rowCount: (result.adSets ?? result.adGroups).length };
  }

  if (name === `${platform}_review_issues`) {
    const result = await reviewIssues(platform, service);
    return { result, rowCount: result.rejected.length + result.inReview.length };
  }

  if (name === 'google_search_terms') {
    const { currency, terms } = await account.getSearchTerms(requireCampaignId(input?.campaignId), readRange(input));
    const limit = Math.min(Math.max(Math.trunc(Number(input?.limit)) || TERM_LIMIT.default, 1), TERM_LIMIT.max);
    const matching = input?.withoutConversions ? terms.filter((t) => t.spent > 0 && !t.conversions) : terms;
    return {
      result: {
        source,
        currency,
        ...readRange(input),
        totalTerms: matching.length,
        spentOnShown: Math.round(matching.slice(0, limit).reduce((sum, t) => sum + t.spent, 0) * 100) / 100,
        terms: matching.slice(0, limit),
        ...(matching.length > limit && { note: `Showing the ${limit} terms with the most spend out of ${matching.length}.` }),
      },
      rowCount: Math.min(matching.length, limit),
    };
  }

  if (name === 'google_keywords') {
    const { currency, keywords } = await account.getKeywordStats(requireCampaignId(input?.campaignId), readRange(input));
    return { result: { source, currency, ...readRange(input), keywords }, rowCount: keywords.length };
  }

  if (name === 'google_negatives') {
    const negatives = await account.getNegatives();
    return { result: { source, ...negatives }, rowCount: negatives.lists.length + negatives.campaigns.length };
  }

  if (name === 'google_billing') {
    const billing = await account.getBilling();
    return { result: { source, ...billing }, rowCount: 1 };
  }

  throw new AppError(`Unknown ads tool "${name}"`, 400);
}
