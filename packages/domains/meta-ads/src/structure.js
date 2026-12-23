import { CALLS_TO_ACTION, goalFor, readAdSetSettings, fromMinor } from './mapping.js';

const CTA_BY_TYPE = Object.fromEntries(Object.entries(CALLS_TO_ACTION).map(([key, type]) => [type, key]));
const GONE = new Set(['DELETED', 'ARCHIVED']);

const texts = (list) => (list ?? []).map((x) => (typeof x === 'string' ? x : x?.text)).filter(Boolean);
const isWhatsApp = (link, cta) => cta === 'WHATSAPP_MESSAGE' || String(link ?? '').includes('api.whatsapp.com') || String(link ?? '').includes('wa.me');
export const statusOf = (status) => (status === 'ACTIVE' ? 'active' : 'paused');
const IN_REVIEW = new Set(['PENDING_REVIEW', 'IN_PROCESS']);
export const reviewOf = (effectiveStatus) =>
  effectiveStatus === 'DISAPPROVED' ? 'rejected' : IN_REVIEW.has(effectiveStatus) ? 'in_review' : 'approved';
export const isLive = (item) => !GONE.has(item.effective_status ?? item.status);

function contentFrom({ link, cta, primaryTexts, headlines, descriptions, media }) {
  const whatsapp = isWhatsApp(link, cta);
  return {
    destination: whatsapp ? 'whatsapp' : 'website',
    landingPage: whatsapp ? '' : link ?? '',
    callToAction: whatsapp ? 'whatsapp_message' : CTA_BY_TYPE[cta] ?? 'learn_more',
    primaryTexts,
    headlines,
    descriptions,
    media,
  };
}

const feedMedia = (feed) => [
  ...(feed.images ?? []).filter((i) => i.hash).map((i) => ({ kind: 'image', hash: i.hash })),
  ...(feed.videos ?? []).filter((v) => v.video_id).map((v) => ({ kind: 'video', id: String(v.video_id), thumbnailUrl: v.thumbnail_url })),
];

function storyContent(story) {
  const link = story?.link_data;
  if (link && !link.child_attachments?.length && (link.message || link.name || link.image_hash)) {
    return {
      link: link.link,
      cta: link.call_to_action?.type,
      primaryTexts: texts([link.message]),
      headlines: texts([link.name]),
      descriptions: texts([link.description]),
      media: link.image_hash ? [{ kind: 'image', hash: link.image_hash }] : [],
    };
  }
  const video = story?.video_data;
  if (video?.video_id) {
    return {
      link: video.call_to_action?.value?.link,
      cta: video.call_to_action?.type,
      primaryTexts: texts([video.message]),
      headlines: texts([video.title]),
      descriptions: texts([video.link_description]),
      media: [{ kind: 'video', id: String(video.video_id), thumbnailUrl: video.image_url }],
    };
  }
  return null;
}

export const SHAPE_LIMITS = {
  feed: null,
  story: { primaryTexts: 1, headlines: 1, descriptions: 1, media: 1 },
  mixed: { media: 1 },
};

export function readAdContent(creative) {
  const feed = creative?.asset_feed_spec;
  const story = storyContent(creative?.object_story_spec);
  const feedHasTexts = feed && (feed.bodies?.length || feed.titles?.length);
  if (feedHasTexts && (feed.link_urls?.length || feedMedia(feed).length || !story)) {
    return {
      ...contentFrom({
        link: feed.link_urls?.[0]?.website_url,
        cta: feed.call_to_action_types?.[0],
        primaryTexts: texts(feed.bodies),
        headlines: texts(feed.titles),
        descriptions: texts(feed.descriptions),
        media: feedMedia(feed),
      }),
      shape: 'feed',
    };
  }
  if (!story) return null;
  if (feedHasTexts) {
    return {
      ...contentFrom({ ...story, primaryTexts: texts(feed.bodies), headlines: texts(feed.titles), descriptions: texts(feed.descriptions) }),
      shape: 'mixed',
    };
  }
  return { ...contentFrom(story), shape: 'story' };
}

export function shapeProblem(shape, ad) {
  const limits = SHAPE_LIMITS[shape];
  if (!limits) return null;
  for (const field of ['primaryTexts', 'headlines', 'descriptions']) {
    if (limits[field] && ad[field].length > limits[field]) return `"${ad.name}" can only have one of each text. Make a new ad to use more.`;
  }
  if (ad.media.length !== 1) return `"${ad.name}" needs exactly one image or video.`;
  return null;
}

function withMedia(story, item, thumbnailUrl) {
  const video = story.video_data;
  if (video) {
    if (item.kind !== 'video') return { problem: 'This ad was made with a video, so it can only be swapped for another video.' };
    if (String(video.video_id) === item.id) return { story };
    const { image_hash: _hash, ...rest } = video;
    return { story: { ...story, video_data: { ...rest, video_id: item.id, image_url: thumbnailUrl ?? item.thumbnailUrl } } };
  }
  if (item.kind !== 'image') return { problem: 'This ad was made with an image, so it can only be swapped for another image.' };
  const { picture: _picture, ...link } = story.link_data;
  return { story: { ...story, link_data: { ...link, image_hash: item.hash } } };
}

const optional = (key, value) => (value ? { [key]: value } : {});

function withStoryTexts(story, ad) {
  const [message, headline, description] = [ad.primaryTexts[0], ad.headlines[0], ad.descriptions[0]];
  if (story.video_data) {
    const { message: _m, title: _t, link_description: _d, ...video } = story.video_data;
    return { ...story, video_data: { ...video, ...optional('message', message), ...optional('title', headline), ...optional('link_description', description) } };
  }
  const { message: _m, name: _n, description: _d, ...link } = story.link_data;
  return { ...story, link_data: { ...link, ...optional('message', message), ...optional('name', headline), ...optional('description', description) } };
}

function withWebsiteLink(story, ad, ctaType) {
  if (ad.destination !== 'website') return story;
  const key = story.video_data ? 'video_data' : 'link_data';
  const spec = story[key];
  const callToAction = { ...(spec.call_to_action ?? {}), type: ctaType, value: { ...(spec.call_to_action?.value ?? {}), link: ad.landingPage } };
  return { ...story, [key]: { ...spec, ...(key === 'link_data' ? { link: ad.landingPage } : {}), call_to_action: callToAction } };
}

export function replacementCreative({ name, ad, original, thumbnailUrl, ctaType, urlTags }) {
  const content = readAdContent(original);
  const problem = shapeProblem(content.shape, ad);
  if (problem) return { problem };
  const swapped = withMedia(original.object_story_spec, ad.media[0], thumbnailUrl);
  if (swapped.problem) return swapped;
  const story = withWebsiteLink(swapped.story, ad, ctaType);
  const tags = ad.destination === 'website' ? { url_tags: original.url_tags || urlTags } : {};
  if (content.shape === 'story') return { params: { name, object_story_spec: withStoryTexts(story, ad), ...tags } };
  const { id: _id, descriptions: _descriptions, ...feed } = original.asset_feed_spec;
  return {
    params: {
      name,
      object_story_spec: story,
      asset_feed_spec: {
        ...feed,
        bodies: ad.primaryTexts.map((text) => ({ text })),
        titles: ad.headlines.map((text) => ({ text })),
        ...(ad.descriptions.length ? { descriptions: ad.descriptions.map((text) => ({ text })) } : {}),
      },
      ...tags,
    },
  };
}

export function contentKey(content) {
  if (!content) return null;
  return JSON.stringify([
    content.destination,
    content.destination === 'website' ? content.landingPage.replace(/\/+$/, '') : '',
    content.destination === 'website' ? content.callToAction : 'whatsapp_message',
    content.primaryTexts,
    content.headlines,
    content.descriptions,
    content.media.map((m) => (m.kind === 'image' ? `i:${m.hash}` : `v:${m.id}`)),
  ]);
}

export function destinationOfAdSet(adSet) {
  return adSet.destination_type === 'WHATSAPP' ? 'whatsapp' : 'website';
}

export function buildStructure({ account, campaign, adSets, ads, imageUrls }) {
  const currency = account.currency;
  const timeZone = account.timezone_name;
  const liveSets = adSets.filter(isLive);
  const budgeted = liveSets.filter((s) => s.daily_budget);
  return {
    id: campaign.id,
    name: campaign.name,
    objective: goalFor(campaign.objective),
    status: statusOf(campaign.status),
    dailyBudget: fromMinor(campaign.daily_budget ?? budgeted.reduce((sum, s) => sum + Number(s.daily_budget), 0), currency) ?? 0,
    budgetLevel: campaign.daily_budget ? 'campaign' : 'ad_set',
    adSets: liveSets.map((set) => {
      const settings = readAdSetSettings(set, { currency, timeZone });
      return {
        id: set.id,
        name: set.name,
        status: statusOf(set.status),
        destination: destinationOfAdSet(set),
        countries: settings.countries,
        ageMin: settings.ageMin,
        ageMax: settings.ageMax,
        placements: settings.placements,
        ads: ads
          .filter((ad) => ad.adset_id === set.id && isLive(ad))
          .map((ad) => {
            const content = readAdContent(ad.creative);
            return {
              id: ad.id,
              name: ad.name,
              status: statusOf(ad.status),
              review: reviewOf(ad.effective_status),
              locked: !content,
              ...(content?.shape && SHAPE_LIMITS[content.shape] && { limits: SHAPE_LIMITS[content.shape] }),
              ...(content && {
                ...content,
                media: content.media.map((m) => (m.kind === 'image' ? { ...m, url: imageUrls.get(m.hash) ?? null } : { ...m, url: m.thumbnailUrl ?? null })),
              }),
            };
          }),
      };
    }),
  };
}
