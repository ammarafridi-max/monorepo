import { openAsBlob } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { AppError } from '@travel-suite/utils';
import {
  CALLS_TO_ACTION,
  addDays,
  adSetDelivery,
  buildOverview,
  bucketOwnSales,
  countryCode,
  creativeParams,
  datePartsIn,
  newTargeting,
  objectiveFor,
  readAdSetSettings,
  targetingWith,
  toMinor,
  zonedMidnightUtc,
} from './mapping.js';

const ID = /^\d{5,25}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HASH = /^[a-f0-9]{16,64}$/i;
const LIMITS = { primaryTexts: [1, 5, 2200], headlines: [1, 5, 255], descriptions: [0, 5, 255] };
const MAX_AD_SETS = 10;
const MAX_ADS = 10;
const MAX_MEDIA = 10;
const VIDEO_POLL_MS = 3000;
const VIDEO_WAIT_MS = 120000;

const assertId = (id) => {
  if (!ID.test(String(id ?? ''))) throw new AppError('Invalid ID', 400);
};

function cleanName(value, what) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) throw new AppError(`Give the ${what} a name`, 400);
  if (name.length > 200) throw new AppError(`The ${what} name is too long`, 400);
  return name;
}

function cleanTexts(list, field, label) {
  const [min, max, chars] = LIMITS[field];
  const texts = (Array.isArray(list) ? list : []).filter((t) => typeof t === 'string').map((t) => t.trim()).filter(Boolean);
  if (texts.length < min) throw new AppError(`${label}: add at least ${min}`, 400);
  if (texts.length > max) throw new AppError(`${label}: at most ${max}`, 400);
  if (texts.some((t) => t.length > chars)) throw new AppError(`${label}: one is too long`, 400);
  return texts;
}

function cleanUrl(value) {
  try {
    const url = new URL(String(value ?? '').trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error();
    return url.toString();
  } catch {
    throw new AppError('The landing page must be a full web address', 400);
  }
}

function cleanMedia(list) {
  const media = Array.isArray(list) ? list : [];
  if (!media.length) throw new AppError('Add at least one image or video', 400);
  if (media.length > MAX_MEDIA) throw new AppError(`At most ${MAX_MEDIA} images and videos`, 400);
  return media.map((m) => {
    if (m?.kind === 'image' && HASH.test(m.hash ?? '')) return { kind: 'image', hash: m.hash };
    if (m?.kind === 'video' && ID.test(m.id ?? '')) return { kind: 'video', id: m.id };
    throw new AppError('Upload every image and video first', 400);
  });
}

function cleanAge(value, fallback) {
  const age = value == null ? fallback : Number(value);
  if (!Number.isInteger(age) || age < 18 || age > 65) throw new AppError('Age must be between 18 and 65', 400);
  return age;
}

function cleanCountries(names) {
  const list = Array.isArray(names) ? names : [];
  if (!list.length) throw new AppError('Pick at least one country', 400);
  return list.map((name) => {
    const code = countryCode(name);
    if (!code) throw new AppError(`Unknown country: ${name}`, 400);
    return code;
  });
}

const cleanPlacements = (value) => (value === 'feeds' ? 'feeds' : 'automatic');

export function validateCampaign(body, { maxDailyBudget }) {
  const objective = objectiveFor(body?.objective);
  if (!objective) throw new AppError('Pick what the campaign is for', 400);
  const dailyBudget = Number(body?.dailyBudget);
  if (!(dailyBudget > 0)) throw new AppError('Set a budget per day', 400);
  if (dailyBudget > maxDailyBudget) throw new AppError(`The budget per day can be at most ${maxDailyBudget}`, 400);
  const adSets = Array.isArray(body?.adSets) ? body.adSets : [];
  if (!adSets.length) throw new AppError('Add an ad set', 400);
  if (adSets.length > MAX_AD_SETS) throw new AppError(`At most ${MAX_AD_SETS} ad sets`, 400);

  return {
    name: cleanName(body.name, 'campaign'),
    objective,
    dailyBudget,
    adSets: adSets.map((set) => {
      const ads = Array.isArray(set?.ads) ? set.ads : [];
      if (!ads.length) throw new AppError('Every ad set needs an ad', 400);
      if (ads.length > MAX_ADS) throw new AppError(`At most ${MAX_ADS} ads in an ad set`, 400);
      const ageMin = cleanAge(set.ageMin, 18);
      const ageMax = cleanAge(set.ageMax, 65);
      if (ageMin > ageMax) throw new AppError('The youngest age cannot be above the oldest', 400);
      const cleanAds = ads.map((ad) => {
        const destination = ad?.destination === 'whatsapp' ? 'whatsapp' : 'website';
        return {
          name: cleanName(ad?.name, 'ad'),
          destination,
          landingPage: destination === 'website' ? cleanUrl(ad.landingPage) : '',
          callToAction: CALLS_TO_ACTION[ad?.callToAction] ? ad.callToAction : 'learn_more',
          primaryTexts: cleanTexts(ad?.primaryTexts, 'primaryTexts', 'Primary text'),
          headlines: cleanTexts(ad?.headlines, 'headlines', 'Headlines'),
          descriptions: cleanTexts(ad?.descriptions, 'descriptions', 'Descriptions'),
          media: cleanMedia(ad?.media),
        };
      });
      const destinations = new Set(cleanAds.map((a) => a.destination));
      if (destinations.size > 1) throw new AppError('All ads in one ad set must go to the same place', 400);
      return {
        name: cleanName(set.name, 'ad set'),
        countryCodes: cleanCountries(set.countries),
        ageMin,
        ageMax,
        placements: cleanPlacements(set.placements),
        destination: [...destinations][0],
        ads: cleanAds,
      };
    }),
  };
}

export function createMetaAdsService({ adsClient, pixelId, pageId, listOwnSales, countryOptions = [], maxDailyBudget = 500, logger }) {
  const inFlight = new Set();

  const ensureConfigured = () => {
    if (!adsClient?.isConfigured?.() || !pageId) throw new AppError('Meta Ads is not set up for this brand', 503);
  };

  const callApi = async (fn) => {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(`Meta: ${err.message}`, 502);
    }
  };

  const getOverview = async ({ from, to } = {}) => {
    ensureConfigured();
    const account = await callApi(() => adsClient.getAccount());
    const timeZone = account.timezone_name;
    const today = datePartsIn(timeZone, new Date());
    const until = DATE.test(to ?? '') && to <= today ? to : today;
    const since = DATE.test(from ?? '') && from <= until ? from : null;

    const [campaigns, adSets, insights] = await callApi(() =>
      Promise.all([adsClient.listCampaigns(), adsClient.listAdSets(), adsClient.getDailyInsights({ since, until })]),
    );

    let leads = [];
    if (listOwnSales) {
      try {
        leads = await listOwnSales({
          from: since ? zonedMidnightUtc(since, timeZone) : new Date(0),
          to: zonedMidnightUtc(addDays(until, 1), timeZone),
        });
      } catch (err) {
        logger?.warn('[meta-ads] own sales lookup failed', { error: err.message });
      }
    }

    return buildOverview({
      account,
      campaigns,
      adSets,
      insights,
      ownSales: bucketOwnSales(leads, { timeZone, campaigns }),
      from: since,
      to: until,
      countryOptions,
    });
  };

  const uploadMedia = async (file) => {
    try {
      ensureConfigured();
      if (!file?.path) throw new AppError('Choose a file to upload', 400);
      const kind = file.mimetype?.startsWith('image/') ? 'image' : file.mimetype?.startsWith('video/') ? 'video' : null;
      if (!kind) throw new AppError('Only images and videos can be uploaded', 400);
      const upload = { blob: await openAsBlob(file.path, { type: file.mimetype }), filename: file.originalname || kind };
      if (kind === 'image') {
        const res = await callApi(() => adsClient.uploadImage(upload));
        const image = Object.values(res?.images ?? {})[0];
        if (!image?.hash) throw new AppError('Meta did not accept the image', 502);
        return { kind, hash: image.hash };
      }
      const res = await callApi(() => adsClient.uploadVideo(upload));
      if (!res?.id) throw new AppError('Meta did not accept the video', 502);
      return { kind, id: String(res.id) };
    } finally {
      if (file?.path) await unlink(file.path).catch(() => {});
    }
  };

  const waitForVideo = async (id) => {
    const deadline = Date.now() + VIDEO_WAIT_MS;
    for (;;) {
      const video = await callApi(() => adsClient.getVideo(id));
      const status = video?.status?.video_status;
      if (status === 'ready') return video.picture;
      if (status === 'error') throw new AppError('Meta could not process one of the videos', 502);
      if (Date.now() > deadline) throw new AppError('A video is still processing at Meta. Try again in a few minutes.', 503);
      await new Promise((resolve) => setTimeout(resolve, VIDEO_POLL_MS));
    }
  };

  const createCampaign = async (body, performer) => {
    ensureConfigured();
    const plan = validateCampaign(body, { maxDailyBudget });
    for (const set of plan.adSets) {
      const { problem } = adSetDelivery({ objective: plan.objective, destination: set.destination, pixelId, pageId });
      if (problem) throw new AppError(problem, 400);
    }

    const lockKey = plan.name.toLowerCase();
    if (inFlight.has(lockKey)) throw new AppError('This campaign is already being created', 409);
    inFlight.add(lockKey);

    const created = { campaignId: null, creativeIds: [] };
    try {
      const account = await callApi(() => adsClient.getAccount());
      const currency = account.currency;

      const thumbnails = new Map();
      for (const id of new Set(plan.adSets.flatMap((s) => s.ads.flatMap((a) => a.media.filter((m) => m.kind === 'video').map((m) => m.id))))) {
        thumbnails.set(id, await waitForVideo(id));
      }

      const campaign = await callApi(() =>
        adsClient.createCampaign({
          name: plan.name,
          objective: plan.objective,
          status: 'PAUSED',
          buying_type: 'AUCTION',
          special_ad_categories: [],
          daily_budget: toMinor(plan.dailyBudget, currency),
          bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
        }),
      );
      created.campaignId = campaign.id;

      for (const set of plan.adSets) {
        const { params: delivery } = adSetDelivery({ objective: plan.objective, destination: set.destination, pixelId, pageId });
        const adSet = await callApi(() =>
          adsClient.createAdSet({
            name: set.name,
            campaign_id: campaign.id,
            status: 'PAUSED',
            billing_event: 'IMPRESSIONS',
            targeting: newTargeting(set),
            ...delivery,
          }),
        );
        for (const ad of set.ads) {
          const media = ad.media.map((m) => (m.kind === 'video' ? { ...m, thumbnailUrl: thumbnails.get(m.id) } : m));
          const creative = await callApi(() => adsClient.createCreative(creativeParams({ name: ad.name, ad, media, pageId })));
          created.creativeIds.push(creative.id);
          await callApi(() => adsClient.createAd({ name: ad.name, adset_id: adSet.id, creative: { creative_id: creative.id }, status: 'PAUSED' }));
        }
      }

      logger?.info('[meta-ads] campaign created', { campaignId: campaign.id, performer });
      return { id: campaign.id };
    } catch (err) {
      const leftovers = await cleanUp(created);
      logger?.warn('[meta-ads] campaign create failed', { error: err.message, performer, leftovers });
      if (leftovers.length) {
        throw new AppError(`${err.message} Some paused pieces may be left in Ads Manager.`, err.statusCode ?? 502);
      }
      throw err;
    } finally {
      inFlight.delete(lockKey);
    }
  };

  const cleanUp = async ({ campaignId, creativeIds }) => {
    const leftovers = [];
    const ids = [...(campaignId ? [campaignId] : []), ...creativeIds];
    for (const id of ids) {
      try {
        await adsClient.remove(id);
      } catch (err) {
        leftovers.push({ id, error: err.message });
      }
    }
    return leftovers;
  };

  const setStatus = async (id, status, performer) => {
    ensureConfigured();
    assertId(id);
    if (!['active', 'paused'].includes(status)) throw new AppError('Invalid status', 400);
    await callApi(() => adsClient.update(id, { status: status === 'active' ? 'ACTIVE' : 'PAUSED' }));
    logger?.info('[meta-ads] campaign status changed', { campaignId: id, status, performer });
    return { id, status };
  };

  const remove = async (id, performer) => {
    ensureConfigured();
    assertId(id);
    await callApi(() => adsClient.update(id, { status: 'DELETED' }));
    logger?.info('[meta-ads] campaign deleted', { campaignId: id, performer });
    return { id };
  };

  const rename = async (id, name, performer) => {
    ensureConfigured();
    assertId(id);
    const clean = cleanName(name, 'campaign');
    await callApi(() => adsClient.update(id, { name: clean }));
    logger?.info('[meta-ads] campaign renamed', { campaignId: id, performer });
    return { id, name: clean };
  };

  const updateSettings = async (id, changes = {}, performer) => {
    ensureConfigured();
    assertId(id);
    const [account, campaign, adSets] = await callApi(() =>
      Promise.all([adsClient.getAccount(), adsClient.getCampaign(id), adsClient.listCampaignAdSets(id)]),
    );
    const currency = account.currency;
    const timeZone = account.timezone_name;
    const live = adSets.filter((s) => !['DELETED', 'ARCHIVED'].includes(s.effective_status));
    if (!live.length) throw new AppError('This campaign has no ad sets to change', 400);
    const current = readAdSetSettings(live[0], { currency, timeZone });
    const updates = [];

    if (changes.conversionGoal != null && objectiveFor(changes.conversionGoal) !== campaign.objective) {
      throw new AppError('Meta does not let a campaign change its goal. Create a new campaign instead.', 400);
    }

    if (changes.dailyBudget != null) {
      const budget = Number(changes.dailyBudget);
      if (!(budget > 0) || budget > maxDailyBudget) throw new AppError(`The budget per day must be between 1 and ${maxDailyBudget}`, 400);
      const minor = toMinor(budget, currency);
      if (campaign.daily_budget) {
        if (Number(campaign.daily_budget) !== minor) updates.push([id, { daily_budget: minor }]);
      } else {
        const budgeted = live.filter((s) => s.daily_budget);
        if (budgeted.length !== 1) throw new AppError('This campaign sets a budget on each ad set. Change those in Ads Manager.', 400);
        if (Number(budgeted[0].daily_budget) !== minor) updates.push([budgeted[0].id, { daily_budget: minor }]);
      }
    }

    if (changes.bidding != null) {
      const costCap = changes.bidding === 'cost_cap';
      const target = costCap ? Number(changes.targetCps) : null;
      if (costCap && !(target > 0)) throw new AppError('Set a target cost per sale', 400);
      const strategy = costCap ? 'COST_CAP' : 'LOWEST_COST_WITHOUT_CAP';
      const wasCostCap = campaign.bid_strategy === 'COST_CAP' || live.some((s) => s.bid_amount);
      if (costCap !== wasCostCap || (costCap && target !== current.targetCps)) {
        if (campaign.daily_budget) updates.push([id, { bid_strategy: strategy }]);
        for (const s of live) {
          updates.push([s.id, costCap ? { bid_strategy: strategy, bid_amount: toMinor(target, currency) } : { bid_strategy: strategy }]);
        }
      }
    }

    const targeting = {};
    if (changes.countries != null) {
      const codes = cleanCountries(changes.countries);
      if ([...codes].sort().join() !== current.countries.map(countryCode).sort().join()) targeting.countries = codes;
    }
    if (changes.ageMin != null || changes.ageMax != null) {
      const ageMin = cleanAge(changes.ageMin, current.ageMin);
      const ageMax = cleanAge(changes.ageMax, current.ageMax);
      if (ageMin > ageMax) throw new AppError('The youngest age cannot be above the oldest', 400);
      if (ageMin !== current.ageMin || ageMax !== current.ageMax) Object.assign(targeting, { ageMin, ageMax });
    }
    if (changes.placements != null && cleanPlacements(changes.placements) !== current.placements) {
      targeting.placements = cleanPlacements(changes.placements);
    }
    if (Object.keys(targeting).length) {
      for (const s of live) updates.push([s.id, { targeting: targetingWith(s.targeting ?? {}, targeting) }]);
    }

    if (changes.endDate !== undefined && (changes.endDate || null) !== current.endDate) {
      if (changes.endDate && !DATE.test(changes.endDate)) throw new AppError('Invalid end date', 400);
      const endTime = changes.endDate ? Math.floor(zonedMidnightUtc(addDays(changes.endDate, 1), timeZone).getTime() / 1000) - 1 : 0;
      for (const s of live) updates.push([s.id, { end_time: endTime }]);
    }

    for (const [targetId, params] of updates) {
      await callApi(() => adsClient.update(targetId, params));
    }
    logger?.info('[meta-ads] campaign settings changed', { campaignId: id, performer, updates: updates.length });
    return { id, updated: updates.length };
  };

  return { getOverview, uploadMedia, createCampaign, setStatus, remove, rename, updateSettings };
}
