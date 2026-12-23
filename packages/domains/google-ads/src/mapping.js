export const GOALS = [
  { value: 'conversions', label: 'Sales and leads', short: 'Sales and leads' },
  { value: 'clicks', label: 'Website visits', short: 'Visits' },
];

export const MATCH_TYPES = { broad: 'BROAD', phrase: 'PHRASE', exact: 'EXACT' };
export const FINAL_URL_SUFFIX = 'utm_source=google&utm_medium=cpc&utm_campaign={campaignid}';
export const NO_END_DATE = '2037-12-30 23:59:59';
export const CLICK_VIEW_DAYS = 89;

export const toMicros = (amount) => Math.round(Number(amount) * 1_000_000);
export const fromMicros = (micros) => (micros == null || micros === '' ? null : Math.round(Number(micros) / 10_000) / 100);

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

export function readBidding(campaign) {
  const type = campaign.biddingStrategyType;
  if (type === 'TARGET_SPEND' || type === 'MANUAL_CPC') return { bidding: 'clicks', targetCps: null };
  const target = campaign.maximizeConversions?.targetCpaMicros ?? campaign.targetCpa?.targetCpaMicros;
  return Number(target) > 0 ? { bidding: 'target_cps', targetCps: fromMicros(target) } : { bidding: 'conversions', targetCps: null };
}

export function biddingFields(bidding, targetCps) {
  if (bidding === 'clicks') return { fields: { targetSpend: {} }, mask: ['targetSpend'] };
  const target = bidding === 'target_cps' ? toMicros(targetCps) : 0;
  return {
    fields: { maximizeConversions: target ? { targetCpaMicros: String(target) } : {} },
    mask: ['maximizeConversions.targetCpaMicros'],
  };
}

export function readEndDate(endDateTime) {
  if (!endDateTime) return null;
  const date = String(endDateTime).slice(0, 10);
  return date >= NO_END_DATE.slice(0, 10) ? null : date;
}

export function readTargeting(criteria, { countryByResource, languageByResource }) {
  const byCampaign = new Map();
  for (const row of criteria) {
    const id = String(row.campaign?.id);
    const entry = byCampaign.get(id) ?? { countries: [], languages: [], countryCriteria: new Map(), languageCriteria: new Map() };
    const criterion = row.campaignCriterion ?? {};
    const geo = criterion.location?.geoTargetConstant;
    const language = criterion.language?.languageConstant;
    if (geo && countryByResource.has(geo)) {
      const name = countryByResource.get(geo);
      entry.countries.push(name);
      entry.countryCriteria.set(name, criterion.resourceName);
    }
    if (language && languageByResource.has(language)) {
      const name = languageByResource.get(language);
      entry.languages.push(name);
      entry.languageCriteria.set(name, criterion.resourceName);
    }
    byCampaign.set(id, entry);
  }
  return byCampaign;
}

export function bucketOwnSales(leads, { timeZone, campaigns, campaignByGclid = new Map() }) {
  const idByName = new Map(campaigns.map((c) => [c.name.trim().toLowerCase(), c.id]));
  const ids = new Set(campaigns.map((c) => c.id));
  const byCampaign = new Map();
  for (const lead of leads) {
    const tag = String(lead.campaign ?? '').trim();
    const id = ids.has(tag) ? tag : idByName.get(tag.toLowerCase()) ?? campaignByGclid.get(lead.gclid);
    if (!id || !ids.has(id)) continue;
    const date = datePartsIn(timeZone, new Date(lead.createdAt));
    const days = byCampaign.get(id) ?? new Map();
    days.set(date, (days.get(date) ?? 0) + 1);
    byCampaign.set(id, days);
  }
  return byCampaign;
}

export function gclidLookups(leads, { timeZone, campaigns, today }) {
  const ids = new Set(campaigns.map((c) => c.id));
  const names = new Set(campaigns.map((c) => c.name.trim().toLowerCase()));
  const oldest = addDays(today, -CLICK_VIEW_DAYS);
  const byDate = new Map();
  for (const lead of leads) {
    const tag = String(lead.campaign ?? '').trim();
    if (!lead.gclid || ids.has(tag) || names.has(tag.toLowerCase())) continue;
    const date = datePartsIn(timeZone, new Date(lead.clickedAt ?? lead.createdAt));
    if (date < oldest) continue;
    byDate.set(date, [...(byDate.get(date) ?? []), lead.gclid]);
  }
  return byDate;
}

export function buildOverview({ customer, campaigns, metrics, targeting, ownSales, from, to, countryOptions = [], languageOptions = [] }) {
  const currency = customer.currencyCode;
  const timeZone = customer.timeZone;
  const started = (row) => String(row.campaign.startDateTime ?? '').slice(0, 10) || to;
  const visible = campaigns.filter((row) => started(row) <= to);
  const start = from ?? (visible.length ? visible.map(started).sort()[0] : to);
  const days = daysBetween(start < addDays(to, -1095) ? addDays(to, -1095) : start, to);

  const dailyById = new Map(visible.map((row) => [String(row.campaign.id), new Map()]));
  for (const row of metrics) {
    const daysOf = dailyById.get(String(row.campaign?.id));
    if (!daysOf) continue;
    daysOf.set(row.segments.date, {
      spend: fromMicros(row.metrics?.costMicros ?? 0),
      platformSales: Math.round((Number(row.metrics?.conversions) || 0) * 10) / 10,
    });
  }

  const rows = visible.map((row) => {
    const c = row.campaign;
    const id = String(c.id);
    const insightDays = dailyById.get(id);
    const ownDays = ownSales.get(id) ?? new Map();
    const daily = days
      .filter((date) => insightDays.has(date) || ownDays.has(date))
      .map((date) => ({
        date,
        spend: insightDays.get(date)?.spend ?? 0,
        platformSales: insightDays.get(date)?.platformSales ?? 0,
        ownSales: ownDays.get(date) ?? 0,
      }));
    const total = (key) => Math.round(daily.reduce((sum, d) => sum + d[key], 0) * 100) / 100;
    const { bidding, targetCps } = readBidding(c);
    const target = targeting.get(id);
    return {
      id,
      name: c.name,
      status: c.status === 'ENABLED' ? 'active' : 'paused',
      conversionGoal: bidding === 'clicks' ? 'clicks' : 'conversions',
      dailyBudget: fromMicros(row.campaignBudget?.amountMicros) ?? 0,
      bidding,
      targetCps,
      countries: target?.countries ?? [],
      languages: target?.languages ?? [],
      searchPartners: Boolean(c.networkSettings?.targetSearchNetwork),
      endDate: readEndDate(c.endDateTime),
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
      conversionGoals: GOALS,
      goalLocked: true,
      countries: [...new Set([...countryOptions, ...rows.flatMap((r) => r.countries)])],
      languages: [...new Set([...languageOptions, ...rows.flatMap((r) => r.languages)])],
    },
  };
}

export function resolveUrl(value, base) {
  try {
    const url = new URL(String(value ?? '').trim(), base);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function campaignOperations({ customer, plan, countryResources, languageResources }) {
  let nextId = -1;
  const temp = (kind) => `${customer}/${kind}/${nextId--}`;
  const budget = temp('campaignBudgets');
  const campaign = temp('campaigns');
  const operations = [
    {
      campaignBudgetOperation: {
        create: {
          resourceName: budget,
          name: `${plan.name} ${Date.now()}`,
          amountMicros: String(toMicros(plan.dailyBudget)),
          deliveryMethod: 'STANDARD',
          explicitlyShared: false,
        },
      },
    },
    {
      campaignOperation: {
        create: {
          resourceName: campaign,
          name: plan.name,
          status: 'PAUSED',
          advertisingChannelType: 'SEARCH',
          campaignBudget: budget,
          networkSettings: {
            targetGoogleSearch: true,
            targetSearchNetwork: false,
            targetContentNetwork: false,
            targetPartnerSearchNetwork: false,
          },
          geoTargetTypeSetting: { positiveGeoTargetType: 'PRESENCE' },
          containsEuPoliticalAdvertising: 'DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING',
          finalUrlSuffix: FINAL_URL_SUFFIX,
          ...biddingFields(plan.objective === 'traffic' ? 'clicks' : 'conversions').fields,
        },
      },
    },
    ...countryResources.map((geoTargetConstant) => ({
      campaignCriterionOperation: { create: { campaign, location: { geoTargetConstant } } },
    })),
    ...languageResources.map((languageConstant) => ({
      campaignCriterionOperation: { create: { campaign, language: { languageConstant } } },
    })),
  ];

  const adGroups = plan.adGroups.map((group) => {
    const adGroup = temp('adGroups');
    const index = operations.length;
    operations.push(
      { adGroupOperation: { create: { resourceName: adGroup, campaign, name: group.name, status: 'ENABLED', type: 'SEARCH_STANDARD' } } },
      ...group.keywords.map((k) => ({
        adGroupCriterionOperation: {
          create: { adGroup, status: 'ENABLED', keyword: { text: k.text, matchType: MATCH_TYPES[k.match] } },
        },
      })),
      ...group.ads.map((ad) => ({
        adGroupAdOperation: {
          create: {
            adGroup,
            status: 'ENABLED',
            ad: {
              finalUrls: [ad.landingPage],
              responsiveSearchAd: {
                headlines: ad.headlines.map((text) => ({ text })),
                descriptions: ad.descriptions.map((text) => ({ text })),
              },
            },
          },
        },
      })),
    );
    return { index, group };
  });

  return { operations, campaignIndex: 1, adGroups };
}

export function assetOperations({ customer, campaign, adGroups }) {
  let nextId = -1;
  const temp = () => `${customer}/assets/${nextId--}`;
  const operations = [];
  const firstWith = (key) => adGroups.flatMap(({ group }) => group.ads).find((ad) => ad[key]);

  const businessName = firstWith('businessName')?.businessName;
  if (businessName) {
    const asset = temp();
    operations.push(
      { assetOperation: { create: { resourceName: asset, textAsset: { text: businessName } } } },
      { campaignAssetOperation: { create: { campaign, asset, fieldType: 'BUSINESS_NAME' } } },
    );
  }
  const logo = firstWith('logo')?.logo;
  if (logo) operations.push({ campaignAssetOperation: { create: { campaign, asset: logo, fieldType: 'BUSINESS_LOGO' } } });

  for (const { resourceName: adGroup, group } of adGroups) {
    const images = [...new Set(group.ads.flatMap((ad) => ad.images))];
    for (const asset of images) operations.push({ adGroupAssetOperation: { create: { adGroup, asset, fieldType: 'AD_IMAGE' } } });
    const seen = new Set();
    for (const link of group.ads.flatMap((ad) => ad.sitelinks)) {
      const key = `${link.text.toLowerCase()} ${link.url}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const asset = temp();
      operations.push(
        { assetOperation: { create: { resourceName: asset, finalUrls: [link.url], sitelinkAsset: { linkText: link.text } } } },
        { adGroupAssetOperation: { create: { adGroup, asset, fieldType: 'SITELINK' } } },
      );
    }
  }
  return operations;
}
