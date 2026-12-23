import { openAsBlob } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { AppError } from '@travel-suite/utils';
import {
  CALLS_TO_ACTION,
  URL_TAGS,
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
import { buildPerformance } from './performance.js';
import { buildStructure, contentKey, destinationOfAdSet, isLive, readAdContent, replacementCreative } from './structure.js';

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

const cleanStatus = (value) => (value === 'active' ? 'active' : 'paused');
const cleanOptionalId = (value) => {
  if (value == null) return null;
  if (!ID.test(String(value))) throw new AppError('Invalid ID', 400);
  return String(value);
};

function cleanAd(ad) {
  const id = cleanOptionalId(ad?.id);
  const name = cleanName(ad?.name, 'ad');
  if (id && ad.locked) return { id, name, status: cleanStatus(ad.status), locked: true };
  const destination = ad?.destination === 'whatsapp' ? 'whatsapp' : 'website';
  return {
    id,
    name,
    status: cleanStatus(ad?.status),
    destination,
    landingPage: destination === 'website' ? cleanUrl(ad.landingPage) : '',
    callToAction: CALLS_TO_ACTION[ad?.callToAction] ? ad.callToAction : 'learn_more',
    primaryTexts: cleanTexts(ad?.primaryTexts, 'primaryTexts', 'Primary text'),
    headlines: cleanTexts(ad?.headlines, 'headlines', 'Headlines'),
    descriptions: cleanTexts(ad?.descriptions, 'descriptions', 'Descriptions'),
    media: cleanMedia(ad?.media),
  };
}

function cleanAdSet(set) {
  const ads = Array.isArray(set?.ads) ? set.ads : [];
  if (!ads.length) throw new AppError('Every ad set needs an ad', 400);
  if (ads.length > MAX_ADS) throw new AppError(`At most ${MAX_ADS} ads in an ad set`, 400);
  const ageMin = cleanAge(set.ageMin, 18);
  const ageMax = cleanAge(set.ageMax, 65);
  if (ageMin > ageMax) throw new AppError('The youngest age cannot be above the oldest', 400);
  const cleanAds = ads.map(cleanAd);
  const destinations = new Set(cleanAds.filter((a) => !a.locked).map((a) => a.destination));
  if (destinations.size > 1) throw new AppError('All ads in one ad set must go to the same place', 400);
  return {
    id: cleanOptionalId(set.id),
    name: cleanName(set.name, 'ad set'),
    status: cleanStatus(set.status),
    countryCodes: cleanCountries(set.countries),
    ageMin,
    ageMax,
    placements: cleanPlacements(set.placements),
    destination: [...destinations][0] ?? null,
    ads: cleanAds,
  };
}

function cleanBudget(value, maxDailyBudget) {
  const dailyBudget = Number(value);
  if (!(dailyBudget > 0)) throw new AppError('Set a budget per day', 400);
  if (dailyBudget > maxDailyBudget) throw new AppError(`The budget per day can be at most ${maxDailyBudget}`, 400);
  return dailyBudget;
}

function cleanAdSets(list) {
  const adSets = Array.isArray(list) ? list : [];
  if (!adSets.length) throw new AppError('Add an ad set', 400);
  if (adSets.length > MAX_AD_SETS) throw new AppError(`At most ${MAX_AD_SETS} ad sets`, 400);
  return adSets.map(cleanAdSet);
}

export function validateCampaign(body, { maxDailyBudget }) {
  const objective = objectiveFor(body?.objective);
  if (!objective) throw new AppError('Pick what the campaign is for', 400);
  const dailyBudget = cleanBudget(body?.dailyBudget, maxDailyBudget);
  return {
    name: cleanName(body?.name, 'campaign'),
    objective,
    dailyBudget,
    adSets: cleanAdSets(body?.adSets).map((set) => ({
      ...set,
      status: 'active',
      ads: set.ads.map((ad) => ({ ...ad, status: 'active' })),
    })),
  };
}

const cleanEditObjective = (goal) => {
  if (goal == null) return null;
  const objective = objectiveFor(goal);
  if (!objective) throw new AppError('Pick what the campaign is for', 400);
  return objective;
};

export function validateEdit(body, { maxDailyBudget }) {
  const ids = (list) => (Array.isArray(list) ? list : []).map(cleanOptionalId).filter(Boolean);
  return {
    name: cleanName(body?.name, 'campaign'),
    objective: cleanEditObjective(body?.objective),
    status: body?.status == null ? null : cleanStatus(body.status),
    dailyBudget: cleanBudget(body?.dailyBudget, maxDailyBudget),
    adSets: cleanAdSets(body?.adSets),
    removed: { adSets: ids(body?.removed?.adSets), ads: ids(body?.removed?.ads) },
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

  const thumbnailsFor = async (ads) => {
    const thumbnails = new Map();
    const ids = new Set(ads.flatMap((a) => (a.media ?? []).filter((m) => m.kind === 'video').map((m) => m.id)));
    for (const id of ids) thumbnails.set(id, await waitForVideo(id));
    return thumbnails;
  };

  const newCreative = async (ad, thumbnails, created) => {
    const media = ad.media.map((m) => (m.kind === 'video' ? { ...m, thumbnailUrl: thumbnails.get(m.id) } : m));
    const creative = await callApi(() => adsClient.createCreative(creativeParams({ name: ad.name, ad, media, pageId })));
    created.creativeIds.push(creative.id);
    return creative.id;
  };

  const replaceCreative = async (ad, original, thumbnails, created) => {
    if (readAdContent(original).shape === 'feed') return newCreative(ad, thumbnails, created);
    const item = ad.media[0];
    const { params, problem } = replacementCreative({
      name: ad.name,
      ad,
      original,
      thumbnailUrl: item?.kind === 'video' ? thumbnails.get(item.id) : undefined,
      ctaType: CALLS_TO_ACTION[ad.callToAction] ?? 'LEARN_MORE',
      urlTags: URL_TAGS,
    });
    if (problem) throw new AppError(problem, 400);
    const creative = await callApi(() => adsClient.createCreative(params));
    created.creativeIds.push(creative.id);
    return creative.id;
  };

  const metaStatus = (status) => (status === 'active' ? 'ACTIVE' : 'PAUSED');

  const createAdIn = async (adSetId, ad, thumbnails, created) => {
    const creativeId = await newCreative(ad, thumbnails, created);
    const res = await callApi(() =>
      adsClient.createAd({ name: ad.name, adset_id: adSetId, creative: { creative_id: creativeId }, status: metaStatus(ad.status) }),
    );
    created.adIds.push(res.id);
    return res.id;
  };

  const createAdSetIn = async (campaignId, objective, set, thumbnails, created) => {
    const { params: delivery, problem } = adSetDelivery({ objective, destination: set.destination, pixelId, pageId });
    if (problem) throw new AppError(problem, 400);
    const adSet = await callApi(() =>
      adsClient.createAdSet({
        name: set.name,
        campaign_id: campaignId,
        status: metaStatus(set.status),
        billing_event: 'IMPRESSIONS',
        targeting: newTargeting(set),
        ...delivery,
      }),
    );
    created.adSetIds.push(adSet.id);
    for (const ad of set.ads) await createAdIn(adSet.id, ad, thumbnails, created);
    return adSet.id;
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

    const created = { campaignId: null, adSetIds: [], adIds: [], creativeIds: [] };
    try {
      const account = await callApi(() => adsClient.getAccount());
      const thumbnails = await thumbnailsFor(plan.adSets.flatMap((s) => s.ads));
      const campaign = await callApi(() =>
        adsClient.createCampaign({
          name: plan.name,
          objective: plan.objective,
          status: 'PAUSED',
          buying_type: 'AUCTION',
          special_ad_categories: [],
          daily_budget: toMinor(plan.dailyBudget, account.currency),
          bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
        }),
      );
      created.campaignId = campaign.id;
      for (const set of plan.adSets) await createAdSetIn(campaign.id, plan.objective, set, thumbnails, created);

      logger?.info('[meta-ads] campaign created', { campaignId: campaign.id, performer });
      return { id: campaign.id };
    } catch (err) {
      const leftovers = await cleanUp({ campaignId: created.campaignId, creativeIds: created.creativeIds });
      logger?.warn('[meta-ads] campaign create failed', { error: err.message, performer, leftovers });
      if (leftovers.length) {
        throw new AppError(`${err.message} Some paused pieces may be left in Ads Manager.`, err.statusCode ?? 502);
      }
      throw err;
    } finally {
      inFlight.delete(lockKey);
    }
  };

  const loadCampaign = async (id) => {
    const [account, campaign, adSets, ads] = await callApi(() =>
      Promise.all([adsClient.getAccount(), adsClient.getCampaign(id), adsClient.listCampaignAdSets(id), adsClient.listCampaignAds(id)]),
    );
    return { account, campaign, adSets, ads };
  };

  const getStructure = async (id) => {
    ensureConfigured();
    assertId(id);
    const loaded = await loadCampaign(id);
    const hashes = [...new Set(loaded.ads.flatMap((ad) => (readAdContent(ad.creative)?.media ?? []).filter((m) => m.kind === 'image').map((m) => m.hash)))];
    let imageUrls = new Map();
    try {
      imageUrls = new Map((await adsClient.getImages(hashes)).map((img) => [img.hash, img.url]));
    } catch (err) {
      logger?.warn('[meta-ads] image lookup failed', { error: err.message });
    }
    return buildStructure({ ...loaded, imageUrls });
  };

  const saveCampaign = async (id, body, performer) => {
    ensureConfigured();
    assertId(id);
    const plan = validateEdit(body, { maxDailyBudget });
    const lockKey = `edit:${id}`;
    if (inFlight.has(lockKey)) throw new AppError('This campaign is already being saved', 409);
    inFlight.add(lockKey);

    const created = { campaignId: null, adSetIds: [], adIds: [], creativeIds: [] };
    let done = 0;
    const step = async (fn) => {
      await callApi(fn);
      done += 1;
    };

    try {
      const { account, campaign, adSets, ads } = await loadCampaign(id);
      const currency = account.currency;
      const liveSets = new Map(adSets.filter(isLive).map((s) => [s.id, s]));
      const liveAds = new Map(ads.filter(isLive).map((a) => [a.id, a]));

      for (const set of plan.adSets) {
        if (set.id && !liveSets.has(set.id)) throw new AppError(`The ad set "${set.name}" no longer exists in Meta`, 409);
        for (const ad of set.ads) {
          if (ad.id && liveAds.get(ad.id)?.adset_id !== set.id) throw new AppError(`The ad "${ad.name}" no longer exists in that ad set`, 409);
        }
        const existing = liveSets.get(set.id);
        if (existing && set.destination && set.destination !== destinationOfAdSet(existing)) {
          throw new AppError(`The ads in "${set.name}" must keep going to the ${destinationOfAdSet(existing) === 'whatsapp' ? 'WhatsApp chat' : 'website'}`, 400);
        }
      }

      const objective = plan.objective ?? campaign.objective;
      const deliveries = [];
      if (objective !== campaign.objective) {
        for (const existing of liveSets.values()) {
          const { params, problem } = adSetDelivery({ objective, destination: destinationOfAdSet(existing), pixelId, pageId });
          if (problem) throw new AppError(`"${existing.name}": ${problem}`, 400);
          const { destination_type: _destination, ...delivery } = params;
          deliveries.push([existing.id, delivery]);
        }
      }

      const thumbnails = await thumbnailsFor(plan.adSets.flatMap((s) => s.ads.filter((a) => !a.locked)));

      if (objective !== campaign.objective) {
        await step(() => adsClient.update(id, { objective }));
        for (const [setId, delivery] of deliveries) await step(() => adsClient.update(setId, delivery));
      }

      const campaignChanges = {};
      if (plan.name !== campaign.name) campaignChanges.name = plan.name;
      const minor = toMinor(plan.dailyBudget, currency);
      if (campaign.daily_budget && Number(campaign.daily_budget) !== minor) campaignChanges.daily_budget = minor;
      if (!campaign.daily_budget) {
        const budgeted = [...liveSets.values()].filter((s) => s.daily_budget);
        const current = budgeted.reduce((sum, s) => sum + Number(s.daily_budget), 0);
        if (current !== minor) {
          if (budgeted.length !== 1) throw new AppError('This campaign sets a budget on each ad set. Change those in Ads Manager.', 400);
          await step(() => adsClient.update(budgeted[0].id, { daily_budget: minor }));
        }
      }
      if (Object.keys(campaignChanges).length) await step(() => adsClient.update(id, campaignChanges));

      for (const adId of plan.removed.ads) if (liveAds.has(adId)) await step(() => adsClient.update(adId, { status: 'DELETED' }));
      for (const setId of plan.removed.adSets) if (liveSets.has(setId)) await step(() => adsClient.update(setId, { status: 'DELETED' }));

      for (const set of plan.adSets) {
        const existing = liveSets.get(set.id);
        if (!existing) {
          if (!set.destination) throw new AppError(`Add an ad to "${set.name}"`, 400);
          await createAdSetIn(id, objective, set, thumbnails, created);
          done += 1;
          continue;
        }

        const now = readAdSetSettings(existing, { currency, timeZone: account.timezone_name });
        const setChanges = {};
        if (set.name !== existing.name) setChanges.name = set.name;
        if (metaStatus(set.status) !== existing.status) setChanges.status = metaStatus(set.status);
        const targeting = {};
        if ([...set.countryCodes].sort().join() !== now.countries.map(countryCode).sort().join()) targeting.countries = set.countryCodes;
        if (set.ageMin !== now.ageMin || set.ageMax !== now.ageMax) Object.assign(targeting, { ageMin: set.ageMin, ageMax: set.ageMax });
        if (set.placements !== now.placements) targeting.placements = set.placements;
        if (Object.keys(targeting).length) setChanges.targeting = targetingWith(existing.targeting ?? {}, targeting);
        if (Object.keys(setChanges).length) await step(() => adsClient.update(set.id, setChanges));

        for (const ad of set.ads) {
          const current = liveAds.get(ad.id);
          if (!current) {
            await createAdIn(set.id, ad, thumbnails, created);
            done += 1;
            continue;
          }
          const adChanges = {};
          if (ad.name !== current.name) adChanges.name = ad.name;
          if (metaStatus(ad.status) !== current.status) adChanges.status = metaStatus(ad.status);
          if (!ad.locked && contentKey(ad) !== contentKey(readAdContent(current.creative))) {
            adChanges.creative = { creative_id: await replaceCreative(ad, current.creative, thumbnails, created) };
          }
          if (Object.keys(adChanges).length) await step(() => adsClient.update(ad.id, adChanges));
        }
      }

      if (plan.status && metaStatus(plan.status) !== campaign.status) await step(() => adsClient.update(id, { status: metaStatus(plan.status) }));

      logger?.info('[meta-ads] campaign saved', { campaignId: id, performer, changes: done });
      return { id, changes: done };
    } catch (err) {
      logger?.warn('[meta-ads] campaign save failed', { campaignId: id, performer, done, error: err.message });
      if (done) throw new AppError(`Saved ${done} change${done === 1 ? '' : 's'}, then Meta stopped: ${err.message}`, err.statusCode ?? 502);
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

  const getPerformance = async (id, { from, to } = {}) => {
    ensureConfigured();
    assertId(id);
    const { account, campaign, adSets, ads } = await loadCampaign(id);
    const timeZone = account.timezone_name;
    const today = datePartsIn(timeZone, new Date());
    const until = DATE.test(to ?? '') && to <= today ? to : today;
    const since = DATE.test(from ?? '') && from <= until ? from : null;
    const insights = await callApi(() => adsClient.getObjectInsights(id, { level: 'ad', since, until }));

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

    return buildPerformance({ account, campaign, adSets, ads, insights, leads, from: since, to: until });
  };

  return { getOverview, uploadMedia, createCampaign, getStructure, getPerformance, saveCampaign, setStatus, remove, rename, updateSettings };
}
