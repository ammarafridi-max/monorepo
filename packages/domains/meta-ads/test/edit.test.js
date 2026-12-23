import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { buildStructure, contentKey, readAdContent, replacementCreative } from '../src/structure.js';
import { createMetaAdsService } from '../src/service.js';

const FEED_CREATIVE = {
  id: '900001',
  asset_feed_spec: {
    bodies: [{ text: 'Primary' }],
    titles: [{ text: 'Headline' }],
    descriptions: [],
    images: [{ hash: 'a1b2c3d4e5f6a7b8' }],
    link_urls: [{ website_url: 'https://example.com/' }],
    call_to_action_types: ['APPLY_NOW'],
  },
};

const MIXED_CREATIVE = {
  asset_feed_spec: { bodies: [{ text: 'B1' }, { text: 'B2' }], titles: [{ text: 'T1' }], descriptions: [{ text: 'D1' }], optimization_type: 'DEGREES_OF_FREEDOM' },
  object_story_spec: {
    page_id: 'pg',
    instagram_user_id: 'ig1',
    video_data: {
      video_id: '555555',
      image_url: 'https://thumb',
      image_hash: 'abcdabcdabcdabcd',
      page_welcome_message: 'WELCOME',
      call_to_action: { type: 'WHATSAPP_MESSAGE', value: { app_destination: 'WHATSAPP' } },
    },
  },
};

describe('readAdContent', () => {
  it('reads ads made here', () => {
    assert.deepEqual(readAdContent(FEED_CREATIVE), {
      destination: 'website',
      landingPage: 'https://example.com/',
      callToAction: 'apply_now',
      primaryTexts: ['Primary'],
      headlines: ['Headline'],
      descriptions: [],
      media: [{ kind: 'image', hash: 'a1b2c3d4e5f6a7b8' }],
      shape: 'feed',
    });
  });

  it('reads simple Ads Manager ads, including WhatsApp video ads', () => {
    const link = readAdContent({
      object_story_spec: { link_data: { message: 'M', name: 'N', link: 'https://example.com/x', image_hash: 'ffff0000ffff0000', call_to_action: { type: 'LEARN_MORE' } } },
    });
    assert.equal(link.landingPage, 'https://example.com/x');
    const video = readAdContent({
      object_story_spec: { video_data: { video_id: 123456, message: 'M', title: 'T', image_url: 'https://t', call_to_action: { type: 'WHATSAPP_MESSAGE', value: { link: 'https://api.whatsapp.com/send' } } } },
    });
    assert.equal(video.destination, 'whatsapp');
    assert.deepEqual(video.media, [{ kind: 'video', id: '123456', thumbnailUrl: 'https://t' }]);
  });

  it('reads texts from the feed and the video from the story when an ad mixes both', () => {
    const content = readAdContent(MIXED_CREATIVE);
    assert.equal(content.shape, 'mixed');
    assert.equal(content.destination, 'whatsapp');
    assert.deepEqual(content.primaryTexts, ['B1', 'B2']);
    assert.deepEqual(content.media, [{ kind: 'video', id: '555555', thumbnailUrl: 'https://thumb' }]);
  });

  it('keeps the WhatsApp welcome message and page identity when replacing a mixed creative', () => {
    const ad = { ...readAdContent(MIXED_CREATIVE), name: 'Ad', primaryTexts: ['New body'] };
    const { params } = replacementCreative({ name: 'Ad', ad, original: MIXED_CREATIVE, ctaType: 'LEARN_MORE', urlTags: 'x' });
    assert.equal(params.object_story_spec.video_data.page_welcome_message, 'WELCOME');
    assert.equal(params.object_story_spec.instagram_user_id, 'ig1');
    assert.deepEqual(params.asset_feed_spec.bodies, [{ text: 'New body' }]);
    assert.equal(params.asset_feed_spec.optimization_type, 'DEGREES_OF_FREEDOM');
    assert.equal(params.url_tags, undefined);
  });

  it('rewrites a single link ad in place and refuses a second text', () => {
    const original = {
      object_story_spec: { page_id: 'pg', link_data: { message: 'M', name: 'N', link: 'https://api.whatsapp.com/send', image_hash: 'ffff0000ffff0000', page_welcome_message: 'HI', call_to_action: { type: 'WHATSAPP_MESSAGE' } } },
    };
    const ad = { ...readAdContent(original), name: 'Ad', headlines: ['New'], media: [{ kind: 'image', hash: 'aaaa0000aaaa0000' }] };
    const { params } = replacementCreative({ name: 'Ad', ad, original, ctaType: 'LEARN_MORE' });
    assert.deepEqual(
      { name: params.object_story_spec.link_data.name, hash: params.object_story_spec.link_data.image_hash, welcome: params.object_story_spec.link_data.page_welcome_message },
      { name: 'New', hash: 'aaaa0000aaaa0000', welcome: 'HI' },
    );
    assert.equal(params.asset_feed_spec, undefined);
    assert.match(replacementCreative({ name: 'Ad', ad: { ...ad, headlines: ['A', 'B'] }, original }).problem, /one of each text/);
    assert.match(replacementCreative({ name: 'Ad', ad: { ...ad, media: [{ kind: 'video', id: '1' }] }, original }).problem, /another image/);
  });

  it('leaves formats it cannot edit, like carousels, locked', () => {
    assert.equal(readAdContent({ object_story_spec: { link_data: { message: 'M', child_attachments: [{}] } } }), null);
    const structure = buildStructure({
      account: { currency: 'AED', timezone_name: 'Asia/Dubai' },
      campaign: { id: '100001', name: 'C', objective: 'OUTCOME_LEADS', status: 'PAUSED', daily_budget: '5000' },
      adSets: [{ id: '200001', name: 'S', status: 'ACTIVE', targeting: {} }],
      ads: [{ id: '300001', name: 'A', status: 'ACTIVE', adset_id: '200001', creative: {} }],
      imageUrls: new Map(),
    });
    assert.equal(structure.adSets[0].ads[0].locked, true);
    assert.equal(structure.dailyBudget, 50);
  });

  it('treats trailing slashes and text order the same way Meta does', () => {
    const a = readAdContent(FEED_CREATIVE);
    assert.equal(contentKey(a), contentKey({ ...a, landingPage: 'https://example.com' }));
    assert.notEqual(contentKey(a), contentKey({ ...a, headlines: ['Other'] }));
  });
});

function editStub() {
  const calls = [];
  const adsClient = {
    isConfigured: () => true,
    getAccount: async () => ({ currency: 'AED', timezone_name: 'Asia/Dubai' }),
    getCampaign: async () => ({ id: '100001', name: 'Campaign', objective: 'OUTCOME_LEADS', status: 'ACTIVE', daily_budget: '10000' }),
    listCampaignAdSets: async () => [
      {
        id: '200001',
        name: 'UAE',
        status: 'ACTIVE',
        effective_status: 'ACTIVE',
        destination_type: 'WEBSITE',
        targeting: { geo_locations: { countries: ['AE'] }, age_min: 21, age_max: 55 },
      },
    ],
    listCampaignAds: async () => [
      { id: '300001', name: 'Keep', status: 'ACTIVE', effective_status: 'ACTIVE', adset_id: '200001', creative: FEED_CREATIVE },
      { id: '300002', name: 'Change', status: 'ACTIVE', effective_status: 'ACTIVE', adset_id: '200001', creative: FEED_CREATIVE },
      { id: '300003', name: 'Drop', status: 'ACTIVE', effective_status: 'ACTIVE', adset_id: '200001', creative: FEED_CREATIVE },
    ],
    createCreative: async () => { calls.push(['createCreative']); return { id: '910000' }; },
    createAd: async (p) => { calls.push(['createAd', p.adset_id, p.status]); return { id: '300009' }; },
    update: async (id, params) => { calls.push(['update', id, params]); },
  };
  return { service: createMetaAdsService({ adsClient, pixelId: 'px', pageId: 'pg' }), calls };
}

const AD = (id, name, extra = {}) => ({ id, name, status: 'active', ...readAdContent(FEED_CREATIVE), ...extra });

describe('saveCampaign', () => {
  it('only sends what changed, makes new ads paused and deletes what was removed', async () => {
    const { service, calls } = editStub();
    const result = await service.saveCampaign(
      '100001',
      {
        name: 'Campaign',
        dailyBudget: 100,
        adSets: [
          {
            id: '200001',
            name: 'UAE residents',
            status: 'active',
            countries: ['United Arab Emirates'],
            ageMin: 21,
            ageMax: 55,
            placements: 'automatic',
            ads: [
              AD('300001', 'Keep'),
              AD('300002', 'Change', { headlines: ['New headline'] }),
              { ...AD(null, 'Fresh'), status: 'paused' },
            ],
          },
        ],
        removed: { adSets: [], ads: ['300003'] },
      },
      'me',
    );
    assert.deepEqual(calls, [
      ['update', '300003', { status: 'DELETED' }],
      ['update', '200001', { name: 'UAE residents' }],
      ['createCreative'],
      ['update', '300002', { creative: { creative_id: '910000' } }],
      ['createCreative'],
      ['createAd', '200001', 'PAUSED'],
    ]);
    assert.equal(result.changes, 4);
  });

  it('changes the objective and the ad set delivery to match, then the status last', async () => {
    const { service, calls } = editStub();
    await service.saveCampaign('100001', {
      name: 'Campaign',
      objective: 'traffic',
      status: 'paused',
      dailyBudget: 100,
      adSets: [
        {
          id: '200001',
          name: 'UAE',
          status: 'active',
          countries: ['United Arab Emirates'],
          ageMin: 21,
          ageMax: 55,
          placements: 'automatic',
          ads: [AD('300001', 'Keep'), AD('300002', 'Change'), AD('300003', 'Drop')],
        },
      ],
    });
    assert.deepEqual(calls, [
      ['update', '100001', { objective: 'OUTCOME_TRAFFIC' }],
      ['update', '200001', { optimization_goal: 'LANDING_PAGE_VIEWS' }],
      ['update', '100001', { status: 'PAUSED' }],
    ]);
  });

  it('refuses a Messages objective for an ad set that sends people to the website', async () => {
    const { service, calls } = editStub();
    await assert.rejects(
      service.saveCampaign('100001', {
        name: 'Campaign',
        objective: 'messages',
        dailyBudget: 100,
        adSets: [{ id: '200001', name: 'UAE', countries: ['United Arab Emirates'], ads: [AD('300001', 'Keep')] }],
      }),
      /only send people to WhatsApp/,
    );
    assert.deepEqual(calls, []);
  });

  it('refuses to move an ad set from the website to WhatsApp', async () => {
    const { service } = editStub();
    await assert.rejects(
      service.saveCampaign('100001', {
        name: 'Campaign',
        dailyBudget: 100,
        adSets: [
          {
            id: '200001',
            name: 'UAE',
            countries: ['United Arab Emirates'],
            ads: [AD('300001', 'Keep', { destination: 'whatsapp', landingPage: '' })],
          },
        ],
      }),
      /keep going to the website/,
    );
  });
});

describe('reviewOf', () => {
  it('reads rejected and in review from the effective status', async () => {
    const { reviewOf } = await import('../src/structure.js');
    assert.deepEqual(['DISAPPROVED', 'PENDING_REVIEW', 'IN_PROCESS', 'ACTIVE', 'PAUSED'].map(reviewOf), ['rejected', 'in_review', 'in_review', 'approved', 'approved']);
  });
});
