import { AppError } from '@travel-suite/utils';
import {
  MATCH_TYPES,
  NO_END_DATE,
  addDays,
  assetOperations,
  biddingFields,
  bucketOwnSales,
  buildOverview,
  campaignOperations,
  datePartsIn,
  gclidLookups,
  readBidding,
  readEndDate,
  readTargeting,
  resolveUrl,
  toMicros,
  zonedMidnightUtc,
} from './mapping.js';
import { buildPerformance } from './performance.js';
import {
  adContentKey,
  buildStructure,
  campaignAssetsOf,
  googleStatus,
  groupAssetsByGroup,
  keywordKey,
  readRsa,
  sitelinkKey,
} from './structure.js';

const ID = /^\d{1,20}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ASSET = /^customers\/\d+\/assets\/\d+$/;
const GCLID = /^[A-Za-z0-9_-]{10,200}$/;
const OBJECTIVES = ['leads', 'sales', 'traffic'];
const LIVE = "campaign.status IN ('ENABLED', 'PAUSED')";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const assertId = (id) => {
  if (!ID.test(String(id ?? ''))) throw new AppError('Invalid ID', 400);
};

function cleanName(value, what, max = 255) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) throw new AppError(`Give the ${what} a name`, 400);
  if (name.length > max) throw new AppError(`The ${what} name is too long`, 400);
  return name;
}

function cleanTexts(list, { label, min, max, chars }) {
  const texts = (Array.isArray(list) ? list : []).filter((t) => typeof t === 'string').map((t) => t.trim()).filter(Boolean);
  if (texts.length < min) throw new AppError(`${label}: write at least ${min}`, 400);
  if (texts.length > max) throw new AppError(`${label}: at most ${max}`, 400);
  if (texts.some((t) => t.length > chars)) throw new AppError(`${label}: one is over ${chars} characters`, 400);
  if (new Set(texts.map((t) => t.toLowerCase())).size !== texts.length) throw new AppError(`${label}: remove the repeats`, 400);
  return texts;
}

function cleanKeywords(list) {
  const keywords = (Array.isArray(list) ? list : [])
    .map((k) => ({ text: String(k?.text ?? '').trim().toLowerCase(), match: k?.match }))
    .filter((k) => k.text);
  if (!keywords.length) throw new AppError('Every ad group needs at least one keyword', 400);
  if (keywords.length > 200) throw new AppError('At most 200 keywords in an ad group', 400);
  for (const k of keywords) {
    if (!MATCH_TYPES[k.match]) throw new AppError(`Pick a match type for "${k.text}"`, 400);
    if (k.text.length > 80 || k.text.split(/\s+/).length > 10) throw new AppError(`"${k.text}" is too long for a keyword`, 400);
  }
  return [...new Map(keywords.map((k) => [`${k.match}:${k.text}`, k])).values()];
}

function cleanAsset(value) {
  if (value == null) return null;
  if (!ASSET.test(String(value))) throw new AppError('Upload the logo and images first', 400);
  return value;
}

const cleanStatus = (value) => (value === 'active' ? 'active' : 'paused');
const cleanOptionalId = (value) => {
  if (value == null) return null;
  if (!ID.test(String(value))) throw new AppError('Invalid ID', 400);
  return String(value);
};

function cleanAd(ad) {
  const id = cleanOptionalId(ad?.id);
  const status = cleanStatus(ad?.status);
  const businessName = typeof ad?.businessName === 'string' ? ad.businessName.trim() : '';
  if (businessName.length > 25) throw new AppError('The business name is over 25 characters', 400);
  const images = Array.isArray(ad?.images) ? ad.images : [];
  if (images.length > 20) throw new AppError('At most 20 images', 400);
  const extras = { businessName: businessName || null, logo: cleanAsset(ad?.logo), images: images.map(cleanAsset) };
  if (id && ad.locked) return { id, status, locked: true, ...extras, sitelinks: [] };
  const landingPage = resolveUrl(ad?.landingPage);
  if (!landingPage) throw new AppError('The landing page must be a full web address', 400);
  const sitelinks = (Array.isArray(ad?.sitelinks) ? ad.sitelinks : []).filter((s) => String(s?.text ?? '').trim());
  if (sitelinks.length > 20) throw new AppError('At most 20 sitelinks', 400);
  return {
    id,
    status,
    landingPage,
    headlines: cleanTexts(ad?.headlines, { label: 'Headlines', min: 3, max: 15, chars: 30 }),
    descriptions: cleanTexts(ad?.descriptions, { label: 'Descriptions', min: 2, max: 4, chars: 90 }),
    ...extras,
    sitelinks: sitelinks.map((s) => {
      const text = String(s.text).trim();
      if (text.length > 25) throw new AppError(`The sitelink "${text}" is over 25 characters`, 400);
      const url = resolveUrl(s.url, landingPage);
      if (!url) throw new AppError(`The sitelink "${text}" needs a page`, 400);
      return { text, url };
    }),
  };
}

function cleanGroups(list) {
  const groups = Array.isArray(list) ? list : [];
  if (!groups.length) throw new AppError('Add an ad group', 400);
  if (groups.length > 20) throw new AppError('At most 20 ad groups', 400);
  return groups.map((group) => {
    const ads = Array.isArray(group?.ads) ? group.ads : [];
    if (!ads.length) throw new AppError('Every ad group needs an ad', 400);
    if (ads.length > 3) throw new AppError('Google allows at most 3 ads in an ad group', 400);
    return {
      id: cleanOptionalId(group.id),
      name: cleanName(group.name, 'ad group'),
      status: cleanStatus(group.status),
      keywords: cleanKeywords(group.keywords),
      ads: ads.map(cleanAd),
    };
  });
}

function cleanBudget(value, maxDailyBudget) {
  const dailyBudget = Number(value);
  if (!(dailyBudget > 0)) throw new AppError('Set a budget per day', 400);
  if (dailyBudget > maxDailyBudget) throw new AppError(`The budget per day can be at most ${maxDailyBudget}`, 400);
  return dailyBudget;
}

function cleanTargeting(body, { countryResource, languageResource }) {
  const countries = Array.isArray(body?.countries) ? body.countries : [];
  if (!countries.length) throw new AppError('Pick at least one country', 400);
  const languages = Array.isArray(body?.languages) ? body.languages : [];
  if (!languages.length) throw new AppError('Pick at least one language', 400);
  for (const name of countries) if (!countryResource(name)) throw new AppError(`Google does not know the country "${name}"`, 400);
  for (const name of languages) if (!languageResource(name)) throw new AppError(`Google does not know the language "${name}"`, 400);
  return {
    countries,
    languages,
    countryResources: [...new Set(countries.map(countryResource))],
    languageResources: [...new Set(languages.map(languageResource))],
  };
}

function criteriaOperations({ campaign, wanted, existing, resourceOf, kind, label }) {
  if (wanted == null) return [];
  if (!Array.isArray(wanted) || !wanted.length) throw new AppError(`Pick at least one ${label}`, 400);
  const wantedNames = new Set(
    wanted.map((name) => {
      if (!resourceOf(name)) throw new AppError(`Google does not know the ${label} "${name}"`, 400);
      return name.trim().toLowerCase();
    }),
  );
  const ops = [];
  for (const [name, criterion] of existing) {
    if (!wantedNames.has(name.toLowerCase())) ops.push({ campaignCriterionOperation: { remove: criterion } });
  }
  const have = new Set([...existing.keys()].map((n) => n.toLowerCase()));
  for (const name of wanted) {
    if (have.has(name.trim().toLowerCase())) continue;
    ops.push({
      campaignCriterionOperation: {
        create: {
          campaign,
          ...(kind === 'location' ? { location: { geoTargetConstant: resourceOf(name) } } : { language: { languageConstant: resourceOf(name) } }),
        },
      },
    });
  }
  return ops;
}

export function validateCampaign(body, { maxDailyBudget, countryResource, languageResource }) {
  if (!OBJECTIVES.includes(body?.objective)) throw new AppError('Pick what the campaign is for', 400);
  const { countryResources, languageResources } = cleanTargeting(body, { countryResource, languageResource });
  return {
    name: cleanName(body?.name, 'campaign'),
    objective: body.objective,
    dailyBudget: cleanBudget(body?.dailyBudget, maxDailyBudget),
    countryResources,
    languageResources,
    adGroups: cleanGroups(body?.adGroups),
  };
}

const cleanEditObjective = (value) => {
  if (value == null) return null;
  if (!OBJECTIVES.includes(value)) throw new AppError('Pick what the campaign is for', 400);
  return value;
};

export function validateEdit(body, lookups, { maxDailyBudget }) {
  const ids = (list) => (Array.isArray(list) ? list : []).map(cleanOptionalId).filter(Boolean);
  return {
    name: cleanName(body?.name, 'campaign'),
    objective: cleanEditObjective(body?.objective),
    status: body?.status == null ? null : cleanStatus(body.status),
    dailyBudget: cleanBudget(body?.dailyBudget, maxDailyBudget),
    ...cleanTargeting(body, lookups),
    adGroups: cleanGroups(body?.adGroups),
    removed: { adGroups: ids(body?.removed?.adGroups), ads: ids(body?.removed?.ads) },
  };
}

const MATCH_KEYS = Object.fromEntries(Object.entries(MATCH_TYPES).map(([key, type]) => [type, key]));

export function assetChangeOperations({ customer, campaign, loaded, groups }) {
  let nextId = -1;
  const temp = () => `${customer}/assets/${nextId--}`;
  const ops = [];
  const brand = campaignAssetsOf(loaded.campaignAssets);
  const ads = groups.flatMap(({ group }) => group.ads);
  const businessName = ads.find((ad) => ad.businessName)?.businessName ?? null;
  const logo = ads.find((ad) => ad.logo)?.logo ?? null;

  if ((brand.businessName?.text ?? null) !== businessName) {
    if (brand.businessName) ops.push({ campaignAssetOperation: { remove: brand.businessName.link } });
    if (businessName) {
      const asset = temp();
      ops.push(
        { assetOperation: { create: { resourceName: asset, textAsset: { text: businessName } } } },
        { campaignAssetOperation: { create: { campaign, asset, fieldType: 'BUSINESS_NAME' } } },
      );
    }
  }
  if ((brand.logo?.asset ?? null) !== logo) {
    if (brand.logo) ops.push({ campaignAssetOperation: { remove: brand.logo.link } });
    if (logo) ops.push({ campaignAssetOperation: { create: { campaign, asset: logo, fieldType: 'BUSINESS_LOGO' } } });
  }

  const existingByGroup = groupAssetsByGroup(loaded.groupAssets);
  for (const { group, resourceName: adGroup } of groups) {
    if (!adGroup) continue;
    const existing = (group.id && existingByGroup.get(group.id)) || { images: new Map(), sitelinks: new Map() };
    const images = new Set(group.ads.flatMap((ad) => ad.images));
    for (const [asset, { link }] of existing.images) if (!images.has(asset)) ops.push({ adGroupAssetOperation: { remove: link } });
    for (const asset of images) {
      if (!existing.images.has(asset)) ops.push({ adGroupAssetOperation: { create: { adGroup, asset, fieldType: 'AD_IMAGE' } } });
    }
    const sitelinks = new Map(group.ads.flatMap((ad) => ad.sitelinks).map((s) => [sitelinkKey(s), s]));
    for (const [key, { link }] of existing.sitelinks) if (!sitelinks.has(key)) ops.push({ adGroupAssetOperation: { remove: link } });
    for (const [key, link] of sitelinks) {
      if (existing.sitelinks.has(key)) continue;
      const asset = temp();
      ops.push(
        { assetOperation: { create: { resourceName: asset, finalUrls: [link.url], sitelinkAsset: { linkText: link.text } } } },
        { adGroupAssetOperation: { create: { adGroup, asset, fieldType: 'SITELINK' } } },
      );
    }
  }
  return ops;
}

export function createGoogleAdsService({
  adsClient,
  listOwnSales,
  countryOptions = [],
  languageOptions = [],
  maxDailyBudget = 500,
  logger,
}) {
  const inFlight = new Set();
  let lookups = null;

  const ensureConfigured = () => {
    if (!adsClient?.isConfigured?.()) throw new AppError('Google Ads is not set up for this brand', 503);
  };

  const callApi = async (fn) => {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(`Google: ${err.message}`, 502);
    }
  };

  const getLookups = async () => {
    if (lookups) return lookups;
    const [countries, languages] = await callApi(() =>
      Promise.all([
        adsClient.search(
          "SELECT geo_target_constant.resource_name, geo_target_constant.name FROM geo_target_constant WHERE geo_target_constant.target_type = 'Country' AND geo_target_constant.status = 'ENABLED'",
        ),
        adsClient.search(
          'SELECT language_constant.resource_name, language_constant.name FROM language_constant WHERE language_constant.targetable = TRUE',
        ),
      ]),
    );
    const pairs = (rows, key) => rows.map((r) => [r[key].resourceName, r[key].name]);
    const countryByResource = new Map(pairs(countries, 'geoTargetConstant'));
    const languageByResource = new Map(pairs(languages, 'languageConstant'));
    const invert = (map) => new Map([...map].map(([resource, name]) => [name.toLowerCase(), resource]));
    const countryByName = invert(countryByResource);
    const languageByName = invert(languageByResource);
    lookups = {
      countryByResource,
      languageByResource,
      countryResource: (name) => countryByName.get(String(name).trim().toLowerCase()) ?? null,
      languageResource: (name) => languageByName.get(String(name).trim().toLowerCase()) ?? null,
    };
    return lookups;
  };

  const getCustomer = async () => {
    const [row] = await callApi(() => adsClient.search('SELECT customer.currency_code, customer.time_zone FROM customer'));
    if (!row?.customer) throw new AppError('Google did not return the ad account', 502);
    return row.customer;
  };

  const matchClicks = async (byDate) => {
    const campaignByGclid = new Map();
    for (const [date, gclids] of byDate) {
      const safe = [...new Set(gclids)].filter((g) => GCLID.test(g));
      for (let i = 0; i < safe.length; i += 50) {
        const list = safe.slice(i, i + 50).map((g) => `'${g}'`).join(', ');
        try {
          const rows = await adsClient.search(
            `SELECT click_view.gclid, campaign.id, ad_group.id FROM click_view WHERE segments.date = '${date}' AND click_view.gclid IN (${list})`,
          );
          for (const row of rows) {
            campaignByGclid.set(row.clickView.gclid, { campaignId: String(row.campaign.id), adGroupId: row.adGroup?.id ? String(row.adGroup.id) : null });
          }
        } catch (err) {
          logger?.warn('[google-ads] click lookup failed', { date, error: err.message });
        }
      }
    }
    return campaignByGclid;
  };

  const getOverview = async ({ from, to } = {}) => {
    ensureConfigured();
    const customer = await getCustomer();
    const timeZone = customer.timeZone;
    const today = datePartsIn(timeZone, new Date());
    const until = DATE.test(to ?? '') && to <= today ? to : today;
    const since = DATE.test(from ?? '') && from <= until ? from : null;

    const [found, campaigns, criteria] = await Promise.all([
      getLookups(),
      callApi(() =>
        adsClient.search(
          `SELECT campaign.id, campaign.name, campaign.status, campaign.bidding_strategy_type, campaign.maximize_conversions.target_cpa_micros, campaign.target_cpa.target_cpa_micros, campaign.network_settings.target_search_network, campaign.start_date_time, campaign.end_date_time, campaign_budget.amount_micros FROM campaign WHERE ${LIVE} AND campaign.advertising_channel_type = 'SEARCH'`,
        ),
      ),
      callApi(() =>
        adsClient.search(
          `SELECT campaign.id, campaign_criterion.resource_name, campaign_criterion.location.geo_target_constant, campaign_criterion.language.language_constant FROM campaign_criterion WHERE campaign_criterion.type IN ('LOCATION', 'LANGUAGE') AND campaign_criterion.negative = FALSE AND ${LIVE}`,
        ),
      ),
    ]);

    const earliest = campaigns.map((r) => String(r.campaign.startDateTime ?? '').slice(0, 10)).filter(Boolean).sort()[0];
    const metricsFrom = [since ?? earliest ?? until, addDays(until, -1095)].sort().at(-1);
    const metrics = await callApi(() =>
      adsClient.search(
        `SELECT campaign.id, segments.date, metrics.cost_micros, metrics.conversions FROM campaign WHERE segments.date BETWEEN '${metricsFrom}' AND '${until}' AND ${LIVE} AND campaign.advertising_channel_type = 'SEARCH'`,
      ),
    );

    const campaignList = campaigns.map((r) => ({ id: String(r.campaign.id), name: r.campaign.name }));
    let ownSales = new Map();
    if (listOwnSales) {
      try {
        const leads = await listOwnSales({
          from: since ? zonedMidnightUtc(since, timeZone) : new Date(0),
          to: zonedMidnightUtc(addDays(until, 1), timeZone),
        });
        const clicks = await matchClicks(gclidLookups(leads, { timeZone, campaigns: campaignList, today }));
        const campaignByGclid = new Map([...clicks].map(([gclid, click]) => [gclid, click.campaignId]));
        ownSales = bucketOwnSales(leads, { timeZone, campaigns: campaignList, campaignByGclid });
      } catch (err) {
        logger?.warn('[google-ads] own sales lookup failed', { error: err.message });
      }
    }

    return buildOverview({
      customer,
      campaigns,
      metrics,
      targeting: readTargeting(criteria, found),
      ownSales,
      from: since,
      to: until,
      countryOptions,
      languageOptions,
    });
  };

  const uploadImage = async (file) => {
    ensureConfigured();
    if (!file?.buffer?.length) throw new AppError('Choose an image to upload', 400);
    if (!/^image\/(png|jpeg|gif)$/.test(file.mimetype ?? '')) throw new AppError('Use a PNG, JPG or GIF image', 400);
    if (file.size > MAX_IMAGE_BYTES) throw new AppError('Images must be under 5 MB', 400);
    const res = await callApi(() =>
      adsClient.mutate([
        {
          assetOperation: {
            create: {
              name: `${(file.originalname || 'image').slice(0, 80)} ${Date.now()}`,
              type: 'IMAGE',
              imageAsset: { data: file.buffer.toString('base64') },
            },
          },
        },
      ]),
    );
    const asset = res?.mutateOperationResponses?.[0]?.assetResult?.resourceName;
    if (!asset) throw new AppError('Google did not accept the image', 502);
    return { asset };
  };

  const createCampaign = async (body, performer) => {
    ensureConfigured();
    const found = await getLookups();
    const plan = validateCampaign(body, { maxDailyBudget, ...found });
    const lockKey = plan.name.toLowerCase();
    if (inFlight.has(lockKey)) throw new AppError('This campaign is already being created', 409);
    inFlight.add(lockKey);

    try {
      const customer = adsClient.customerResource;
      const { operations, campaignIndex, adGroups } = campaignOperations({
        customer,
        plan,
        countryResources: plan.countryResources,
        languageResources: plan.languageResources,
      });
      const res = await callApi(() => adsClient.mutate(operations));
      const responses = res?.mutateOperationResponses ?? [];
      const campaign = responses[campaignIndex]?.campaignResult?.resourceName;
      if (!campaign) throw new AppError('Google did not return the new campaign', 502);
      const id = campaign.split('/').at(-1);
      logger?.info('[google-ads] campaign created', { campaignId: id, performer });

      const extras = assetOperations({
        customer,
        campaign,
        adGroups: adGroups.map(({ index, group }) => ({ resourceName: responses[index]?.adGroupResult?.resourceName, group })),
      });
      if (!extras.length) return { id };
      try {
        await adsClient.mutate(extras);
        return { id };
      } catch (err) {
        logger?.warn('[google-ads] campaign extras failed', { campaignId: id, error: err.message });
        return { id, warning: `The campaign was created, but Google did not accept the logo, images or sitelinks: ${err.message}` };
      }
    } finally {
      inFlight.delete(lockKey);
    }
  };

  const campaignResource = (id) => `${adsClient.customerResource}/campaigns/${id}`;

  const updateCampaign = (id, fields, mask) =>
    callApi(() => adsClient.mutate([{ campaignOperation: { update: { resourceName: campaignResource(id), ...fields }, updateMask: mask } }]));

  const setStatus = async (id, status, performer) => {
    ensureConfigured();
    assertId(id);
    if (!['active', 'paused'].includes(status)) throw new AppError('Invalid status', 400);
    await updateCampaign(id, { status: status === 'active' ? 'ENABLED' : 'PAUSED' }, 'status');
    logger?.info('[google-ads] campaign status changed', { campaignId: id, status, performer });
    return { id, status };
  };

  const rename = async (id, name, performer) => {
    ensureConfigured();
    assertId(id);
    const clean = cleanName(name, 'campaign');
    await updateCampaign(id, { name: clean }, 'name');
    logger?.info('[google-ads] campaign renamed', { campaignId: id, performer });
    return { id, name: clean };
  };

  const remove = async (id, performer) => {
    ensureConfigured();
    assertId(id);
    await callApi(() => adsClient.mutate([{ campaignOperation: { remove: campaignResource(id) } }]));
    logger?.info('[google-ads] campaign removed', { campaignId: id, performer });
    return { id };
  };

  const updateSettings = async (id, changes = {}, performer) => {
    ensureConfigured();
    assertId(id);
    const [customer, found] = await Promise.all([getCustomer(), getLookups()]);
    const [row] = await callApi(() =>
      adsClient.search(
        `SELECT campaign.id, campaign.bidding_strategy_type, campaign.maximize_conversions.target_cpa_micros, campaign.target_cpa.target_cpa_micros, campaign.network_settings.target_search_network, campaign.end_date_time, campaign_budget.resource_name, campaign_budget.amount_micros, campaign_budget.explicitly_shared FROM campaign WHERE campaign.id = ${id}`,
      ),
    );
    if (!row) throw new AppError('Campaign not found', 404);
    const criteria = await callApi(() =>
      adsClient.search(
        `SELECT campaign.id, campaign_criterion.resource_name, campaign_criterion.location.geo_target_constant, campaign_criterion.language.language_constant FROM campaign_criterion WHERE campaign.id = ${id} AND campaign_criterion.type IN ('LOCATION', 'LANGUAGE') AND campaign_criterion.negative = FALSE`,
      ),
    );
    const current = readTargeting(criteria, found).get(id) ?? { countries: [], languages: [], countryCriteria: new Map(), languageCriteria: new Map() };
    const operations = [];
    const fields = {};
    const mask = [];

    if (changes.dailyBudget != null) {
      const budget = Number(changes.dailyBudget);
      if (!(budget > 0) || budget > maxDailyBudget) throw new AppError(`The budget per day must be between 1 and ${maxDailyBudget}`, 400);
      if (toMicros(budget) !== Number(row.campaignBudget.amountMicros)) {
        if (row.campaignBudget.explicitlyShared) throw new AppError('This campaign shares its budget with others. Change it in Google Ads.', 400);
        operations.push({
          campaignBudgetOperation: { update: { resourceName: row.campaignBudget.resourceName, amountMicros: String(toMicros(budget)) }, updateMask: 'amountMicros' },
        });
      }
    }

    if (changes.bidding != null) {
      if (!['conversions', 'target_cps', 'clicks'].includes(changes.bidding)) throw new AppError('Invalid bidding', 400);
      const target = changes.bidding === 'target_cps' ? Number(changes.targetCps) : null;
      if (changes.bidding === 'target_cps' && !(target > 0)) throw new AppError('Set a target cost per sale', 400);
      const now = readBidding(row.campaign);
      if (now.bidding !== changes.bidding || (target != null && target !== now.targetCps)) {
        const bid = biddingFields(changes.bidding, target);
        Object.assign(fields, bid.fields);
        mask.push(...bid.mask);
      }
    }

    if (changes.searchPartners != null && Boolean(changes.searchPartners) !== Boolean(row.campaign.networkSettings?.targetSearchNetwork)) {
      fields.networkSettings = { targetSearchNetwork: Boolean(changes.searchPartners) };
      mask.push('networkSettings.targetSearchNetwork');
    }

    if (changes.endDate !== undefined && (changes.endDate || null) !== readEndDate(row.campaign.endDateTime)) {
      if (changes.endDate && !DATE.test(changes.endDate)) throw new AppError('Invalid end date', 400);
      if (changes.endDate && changes.endDate < datePartsIn(customer.timeZone, new Date())) throw new AppError('The end date has passed', 400);
      fields.endDateTime = changes.endDate ? `${changes.endDate} 23:59:59` : NO_END_DATE;
      mask.push('endDateTime');
    }

    const locationOps = criteriaOperations({ campaign: campaignResource(id), wanted: changes.countries, existing: current.countryCriteria, resourceOf: found.countryResource, kind: 'location', label: 'country' });
    const criteriaOps = [
      ...locationOps,
      ...criteriaOperations({ campaign: campaignResource(id), wanted: changes.languages, existing: current.languageCriteria, resourceOf: found.languageResource, kind: 'language', label: 'language' }),
    ];
    const locationsChanged = locationOps.length > 0;
    if (locationsChanged) {
      fields.containsEuPoliticalAdvertising = 'DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING';
      mask.push('containsEuPoliticalAdvertising');
    }

    if (mask.length) {
      operations.push({ campaignOperation: { update: { resourceName: campaignResource(id), ...fields }, updateMask: mask.join(',') } });
    }
    operations.push(...criteriaOps);
    if (operations.length) await callApi(() => adsClient.mutate(operations));
    logger?.info('[google-ads] campaign settings changed', { campaignId: id, performer, operations: operations.length });
    return { id, updated: operations.length };
  };

  const loadCampaign = async (id) => {
    const found = await getLookups();
    const q = (query) => callApi(() => adsClient.search(query));
    const [campaignRows, criteria, groups, keywords, ads, campaignAssets, groupAssets] = await Promise.all([
      q(`SELECT campaign.id, campaign.name, campaign.status, campaign.bidding_strategy_type, campaign.maximize_conversions.target_cpa_micros, campaign.target_cpa.target_cpa_micros, campaign_budget.resource_name, campaign_budget.amount_micros, campaign_budget.explicitly_shared FROM campaign WHERE campaign.id = ${id} AND campaign.status != 'REMOVED'`),
      q(`SELECT campaign.id, campaign_criterion.resource_name, campaign_criterion.location.geo_target_constant, campaign_criterion.language.language_constant FROM campaign_criterion WHERE campaign.id = ${id} AND campaign_criterion.type IN ('LOCATION', 'LANGUAGE') AND campaign_criterion.negative = FALSE`),
      q(`SELECT campaign.id, ad_group.id, ad_group.name, ad_group.status FROM ad_group WHERE campaign.id = ${id} AND ad_group.status != 'REMOVED'`),
      q(`SELECT campaign.id, ad_group.id, ad_group.status, ad_group_criterion.resource_name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type FROM ad_group_criterion WHERE campaign.id = ${id} AND ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE AND ad_group_criterion.status != 'REMOVED' AND ad_group.status != 'REMOVED'`),
      q(`SELECT campaign.id, ad_group.id, ad_group.status, ad_group_ad.resource_name, ad_group_ad.status, ad_group_ad.policy_summary.approval_status, ad_group_ad.policy_summary.review_status, ad_group_ad.ad.id, ad_group_ad.ad.type, ad_group_ad.ad.final_urls, ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.responsive_search_ad.descriptions FROM ad_group_ad WHERE campaign.id = ${id} AND ad_group_ad.status != 'REMOVED' AND ad_group.status != 'REMOVED'`),
      q(`SELECT campaign.id, campaign_asset.resource_name, campaign_asset.field_type, asset.resource_name, asset.text_asset.text, asset.image_asset.full_size.url FROM campaign_asset WHERE campaign.id = ${id} AND campaign_asset.field_type IN ('BUSINESS_NAME', 'BUSINESS_LOGO') AND campaign_asset.status != 'REMOVED'`),
      q(`SELECT campaign.id, ad_group.id, ad_group.status, ad_group_asset.resource_name, ad_group_asset.field_type, asset.resource_name, asset.image_asset.full_size.url, asset.sitelink_asset.link_text, asset.final_urls FROM ad_group_asset WHERE campaign.id = ${id} AND ad_group_asset.field_type IN ('AD_IMAGE', 'SITELINK') AND ad_group_asset.status != 'REMOVED' AND ad_group.status != 'REMOVED'`),
    ]);
    if (!campaignRows[0]) throw new AppError('Campaign not found', 404);
    const targeting = readTargeting(criteria, found).get(String(id));
    return { found, campaignRow: campaignRows[0], targeting, groups, keywords, ads, campaignAssets, groupAssets };
  };

  const getStructure = async (id) => {
    ensureConfigured();
    assertId(id);
    return buildStructure(await loadCampaign(id));
  };

  const saveCampaign = async (id, body, performer) => {
    ensureConfigured();
    assertId(id);
    const loaded = await loadCampaign(id);
    const plan = validateEdit(body, loaded.found, { maxDailyBudget });
    const lockKey = `edit:${id}`;
    if (inFlight.has(lockKey)) throw new AppError('This campaign is already being saved', 409);
    inFlight.add(lockKey);

    try {
      const customer = adsClient.customerResource;
      const campaign = campaignResource(id);
      const { campaignRow, targeting } = loaded;
      const groupIds = new Set(loaded.groups.map((g) => String(g.adGroup.id)));
      const adRows = new Map(loaded.ads.map((a) => [String(a.adGroupAd.ad.id), a]));
      for (const group of plan.adGroups) {
        if (group.id && !groupIds.has(group.id)) throw new AppError(`The ad group "${group.name}" no longer exists in Google`, 409);
        for (const ad of group.ads) {
          if (ad.id && String(adRows.get(ad.id)?.adGroup.id) !== group.id) throw new AppError('One of the ads no longer exists in that ad group', 409);
        }
      }

      const ops = [];
      const campaignFields = {};
      const mask = [];
      if (plan.name !== campaignRow.campaign.name) {
        campaignFields.name = plan.name;
        mask.push('name');
      }
      if (plan.status && googleStatus(plan.status) !== campaignRow.campaign.status) {
        campaignFields.status = googleStatus(plan.status);
        mask.push('status');
      }
      if (plan.objective) {
        const wanted = plan.objective === 'traffic' ? 'clicks' : 'conversions';
        const now = readBidding(campaignRow.campaign).bidding === 'clicks' ? 'clicks' : 'conversions';
        if (wanted !== now) {
          const bid = biddingFields(wanted);
          Object.assign(campaignFields, bid.fields);
          mask.push(...bid.mask);
        }
      }
      if (toMicros(plan.dailyBudget) !== Number(campaignRow.campaignBudget.amountMicros)) {
        if (campaignRow.campaignBudget.explicitlyShared) throw new AppError('This campaign shares its budget with others. Change it in Google Ads.', 400);
        ops.push({
          campaignBudgetOperation: {
            update: { resourceName: campaignRow.campaignBudget.resourceName, amountMicros: String(toMicros(plan.dailyBudget)) },
            updateMask: 'amountMicros',
          },
        });
      }
      const current = targeting ?? { countryCriteria: new Map(), languageCriteria: new Map() };
      const locationOps = criteriaOperations({ campaign, wanted: plan.countries, existing: current.countryCriteria, resourceOf: loaded.found.countryResource, kind: 'location', label: 'country' });
      const languageOps = criteriaOperations({ campaign, wanted: plan.languages, existing: current.languageCriteria, resourceOf: loaded.found.languageResource, kind: 'language', label: 'language' });
      if (locationOps.length) {
        campaignFields.containsEuPoliticalAdvertising = 'DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING';
        mask.push('containsEuPoliticalAdvertising');
      }
      if (mask.length) ops.push({ campaignOperation: { update: { resourceName: campaign, ...campaignFields }, updateMask: mask.join(',') } });
      ops.push(...locationOps, ...languageOps);

      for (const adId of plan.removed.ads) {
        const row = adRows.get(adId);
        if (row && !plan.removed.adGroups.includes(String(row.adGroup.id))) ops.push({ adGroupAdOperation: { remove: row.adGroupAd.resourceName } });
      }
      for (const groupId of plan.removed.adGroups) {
        if (groupIds.has(groupId)) ops.push({ adGroupOperation: { remove: `${customer}/adGroups/${groupId}` } });
      }

      const adCreate = (adGroup, ad) => ({
        adGroupAdOperation: {
          create: {
            adGroup,
            status: googleStatus(ad.status),
            ad: {
              finalUrls: [ad.landingPage],
              responsiveSearchAd: { headlines: ad.headlines.map((text) => ({ text })), descriptions: ad.descriptions.map((text) => ({ text })) },
            },
          },
        },
      });

      let nextId = -1;
      const newGroups = [];
      for (const group of plan.adGroups) {
        if (!group.id) {
          const adGroup = `${customer}/adGroups/${nextId--}`;
          newGroups.push({ index: ops.length, group });
          ops.push({ adGroupOperation: { create: { resourceName: adGroup, campaign, name: group.name, status: googleStatus(group.status), type: 'SEARCH_STANDARD' } } });
          for (const k of group.keywords) {
            ops.push({ adGroupCriterionOperation: { create: { adGroup, status: 'ENABLED', keyword: { text: k.text, matchType: MATCH_TYPES[k.match] } } } });
          }
          for (const ad of group.ads) ops.push(adCreate(adGroup, ad));
          continue;
        }

        const adGroup = `${customer}/adGroups/${group.id}`;
        const existing = loaded.groups.find((g) => String(g.adGroup.id) === group.id).adGroup;
        const groupFields = {};
        if (group.name !== existing.name) groupFields.name = group.name;
        if (googleStatus(group.status) !== existing.status) groupFields.status = googleStatus(group.status);
        if (Object.keys(groupFields).length) {
          ops.push({ adGroupOperation: { update: { resourceName: adGroup, ...groupFields }, updateMask: Object.keys(groupFields).join(',') } });
        }

        const existingKeywords = new Map(
          loaded.keywords
            .filter((k) => String(k.adGroup.id) === group.id && MATCH_KEYS[k.adGroupCriterion.keyword?.matchType])
            .map((k) => [keywordKey({ text: k.adGroupCriterion.keyword.text, match: MATCH_KEYS[k.adGroupCriterion.keyword.matchType] }), k.adGroupCriterion.resourceName]),
        );
        const wantedKeywords = new Set(group.keywords.map(keywordKey));
        for (const [keyword, resource] of existingKeywords) {
          if (!wantedKeywords.has(keyword)) ops.push({ adGroupCriterionOperation: { remove: resource } });
        }
        for (const k of group.keywords) {
          if (!existingKeywords.has(keywordKey(k))) {
            ops.push({ adGroupCriterionOperation: { create: { adGroup, status: 'ENABLED', keyword: { text: k.text, matchType: MATCH_TYPES[k.match] } } } });
          }
        }

        for (const ad of group.ads) {
          const row = adRows.get(ad.id);
          if (!row) {
            ops.push(adCreate(adGroup, ad));
            continue;
          }
          if (googleStatus(ad.status) !== row.adGroupAd.status) {
            ops.push({ adGroupAdOperation: { update: { resourceName: row.adGroupAd.resourceName, status: googleStatus(ad.status) }, updateMask: 'status' } });
          }
          const now = readRsa(row);
          if (!ad.locked && now && adContentKey(ad) !== adContentKey(now)) {
            ops.push({
              adOperation: {
                update: {
                  resourceName: `${customer}/ads/${ad.id}`,
                  finalUrls: [ad.landingPage],
                  responsiveSearchAd: { headlines: ad.headlines.map((text) => ({ text })), descriptions: ad.descriptions.map((text) => ({ text })) },
                },
                updateMask: 'finalUrls,responsiveSearchAd.headlines,responsiveSearchAd.descriptions',
              },
            });
          }
        }
      }

      let responses = [];
      if (ops.length) responses = (await callApi(() => adsClient.mutate(ops)))?.mutateOperationResponses ?? [];

      const extras = assetChangeOperations({
        customer,
        campaign,
        loaded,
        groups: plan.adGroups.map((group) => ({
          group,
          resourceName: group.id
            ? `${customer}/adGroups/${group.id}`
            : responses[newGroups.find((g) => g.group === group).index]?.adGroupResult?.resourceName,
        })),
      });
      logger?.info('[google-ads] campaign saved', { campaignId: id, performer, operations: ops.length });
      if (!extras.length) return { id, changes: ops.length };
      try {
        await adsClient.mutate(extras);
        return { id, changes: ops.length + extras.length };
      } catch (err) {
        logger?.warn('[google-ads] campaign extras failed', { campaignId: id, error: err.message });
        return { id, changes: ops.length, warning: `The changes were saved, but Google did not accept the logo, images or sitelinks: ${err.message}` };
      }
    } finally {
      inFlight.delete(lockKey);
    }
  };

  const getPerformance = async (id, { from, to } = {}) => {
    ensureConfigured();
    assertId(id);
    const customer = await getCustomer();
    const timeZone = customer.timeZone;
    const today = datePartsIn(timeZone, new Date());
    const until = DATE.test(to ?? '') && to <= today ? to : today;
    const since = DATE.test(from ?? '') && from <= until ? from : null;
    const during = `segments.date BETWEEN '${[since ?? addDays(until, -1095), addDays(until, -1095)].sort().at(-1)}' AND '${until}'`;
    const metrics = 'metrics.cost_micros, metrics.conversions, metrics.clicks, metrics.impressions';
    const [[campaignRow], groupRows, adRows] = await callApi(() =>
      Promise.all([
        adsClient.search(
          `SELECT campaign.id, campaign.name, campaign.bidding_strategy_type, campaign.maximize_conversions.target_cpa_micros, campaign.target_cpa.target_cpa_micros FROM campaign WHERE campaign.id = ${id}`,
        ),
        adsClient.search(`SELECT campaign.id, ad_group.id, segments.date, ${metrics} FROM ad_group WHERE campaign.id = ${id} AND ${during}`),
        adsClient.search(`SELECT campaign.id, ad_group.id, ad_group_ad.ad.id, segments.date, ${metrics} FROM ad_group_ad WHERE campaign.id = ${id} AND ${during}`),
      ]),
    );
    if (!campaignRow) throw new AppError('Campaign not found', 404);

    let leads = [];
    let clicks = new Map();
    if (listOwnSales) {
      try {
        leads = await listOwnSales({
          from: since ? zonedMidnightUtc(since, timeZone) : new Date(0),
          to: zonedMidnightUtc(addDays(until, 1), timeZone),
        });
        clicks = await matchClicks(gclidLookups(leads, { timeZone, campaigns: [], today }));
      } catch (err) {
        logger?.warn('[google-ads] own sales lookup failed', { error: err.message });
      }
    }

    return buildPerformance({ customer, campaignRow, groupRows, adRows, leads, clicks, from: since, to: until });
  };

  return { getPerformance, getOverview, uploadImage, createCampaign, getStructure, saveCampaign, setStatus, rename, remove, updateSettings };
}
