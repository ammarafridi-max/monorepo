import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  adSetDelivery,
  bucketOwnSales,
  buildOverview,
  countryCode,
  countryName,
  creativeParams,
  platformResults,
  readAdSetSettings,
  targetingWith,
  toMinor,
} from '../src/mapping.js';
import { validateCampaign } from '../src/service.js';

const ACCOUNT = { currency: 'AED', timezone_name: 'Asia/Dubai' };

describe('countries', () => {
  it('maps names to codes and back', () => {
    assert.equal(countryCode('United Arab Emirates'), 'AE');
    assert.equal(countryCode('saudi arabia'), 'SA');
    assert.equal(countryName('QA'), 'Qatar');
    assert.equal(countryCode('Atlantis'), null);
  });
});

describe('platformResults', () => {
  it('counts leads once even when Meta reports both the total and the pixel event', () => {
    const actions = [
      { action_type: 'lead', value: '4' },
      { action_type: 'offsite_conversion.fb_pixel_lead', value: '4' },
      { action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '2' },
    ];
    assert.equal(platformResults('OUTCOME_LEADS', actions), 6);
  });

  it('falls back to link clicks for traffic and returns 0 for other objectives', () => {
    assert.equal(platformResults('OUTCOME_TRAFFIC', [{ action_type: 'link_click', value: '9' }]), 9);
    assert.equal(platformResults('OUTCOME_AWARENESS', [{ action_type: 'lead', value: '3' }]), 0);
  });
});

describe('targeting', () => {
  it('reads feeds placements and budgets in minor units', () => {
    const settings = readAdSetSettings(
      {
        targeting: {
          geo_locations: { countries: ['AE'] },
          age_min: 21,
          age_max: 55,
          publisher_platforms: ['instagram', 'facebook'],
          facebook_positions: ['feed'],
          instagram_positions: ['stream'],
        },
        bid_amount: 4500,
        end_time: '2027-01-31T23:59:59+0400',
      },
      { currency: 'AED', timeZone: 'Asia/Dubai' },
    );
    assert.deepEqual(settings, {
      countries: ['United Arab Emirates'],
      ageMin: 21,
      ageMax: 55,
      placements: 'feeds',
      endDate: '2027-01-31',
      targetCps: 45,
    });
  });

  it('keeps targeting it does not manage and clears placements for automatic', () => {
    const base = {
      geo_locations: { countries: ['AE'] },
      interests: [{ id: '1' }],
      publisher_platforms: ['facebook'],
      facebook_positions: ['feed'],
    };
    const next = targetingWith(base, { placements: 'automatic', ageMin: 25 });
    assert.deepEqual(next, { geo_locations: { countries: ['AE'] }, interests: [{ id: '1' }], age_min: 25 });
    assert.equal(base.publisher_platforms.length, 1);
  });

  it('converts budgets with the currency decimals', () => {
    assert.equal(toMinor(150, 'AED'), 15000);
    assert.equal(toMinor(150, 'JPY'), 150);
    assert.equal(toMinor(1.5, 'KWD'), 1500);
  });
});

describe('adSetDelivery', () => {
  it('optimises website leads for the pixel lead event', () => {
    const { params } = adSetDelivery({ objective: 'OUTCOME_LEADS', destination: 'website', pixelId: 'px', pageId: 'pg' });
    assert.equal(params.optimization_goal, 'OFFSITE_CONVERSIONS');
    assert.deepEqual(params.promoted_object, { pixel_id: 'px', custom_event_type: 'LEAD' });
  });

  it('refuses sales to WhatsApp and website leads without a pixel', () => {
    assert.ok(adSetDelivery({ objective: 'OUTCOME_SALES', destination: 'whatsapp', pageId: 'pg' }).problem);
    assert.ok(adSetDelivery({ objective: 'OUTCOME_LEADS', destination: 'website', pageId: 'pg' }).problem);
  });
});

describe('creativeParams', () => {
  const ad = {
    destination: 'website',
    landingPage: 'https://example.com/a',
    callToAction: 'apply_now',
    primaryTexts: ['One', 'Two'],
    headlines: ['H'],
    descriptions: [],
  };

  it('tags the link with the campaign id so our leads can be matched', () => {
    const params = creativeParams({ name: 'A', ad, media: [{ kind: 'image', hash: 'abc' }], pageId: 'pg' });
    assert.match(params.url_tags, /utm_campaign=\{\{campaign\.id\}\}/);
    assert.match(params.url_tags, /utm_medium=paid/);
    assert.deepEqual(params.asset_feed_spec.ad_formats, ['SINGLE_IMAGE']);
    assert.deepEqual(params.asset_feed_spec.call_to_action_types, ['APPLY_NOW']);
    assert.equal(params.asset_feed_spec.descriptions, undefined);
  });

  it('uses the automatic format when images and videos are mixed', () => {
    const params = creativeParams({
      name: 'A',
      ad: { ...ad, destination: 'whatsapp' },
      media: [{ kind: 'image', hash: 'abc' }, { kind: 'video', id: '123456', thumbnailUrl: 'https://t' }],
      pageId: 'pg',
    });
    assert.deepEqual(params.asset_feed_spec.ad_formats, ['AUTOMATIC_FORMAT']);
    assert.deepEqual(params.asset_feed_spec.call_to_action_types, ['WHATSAPP_MESSAGE']);
    assert.equal(params.url_tags, undefined);
  });
});

describe('bucketOwnSales', () => {
  it('matches leads by campaign id or name and buckets by the account day', () => {
    const campaigns = [{ id: '120001', name: 'Schengen leads' }];
    const leads = [
      { campaign: '120001', createdAt: '2026-12-20T21:00:00Z' },
      { campaign: 'schengen leads', createdAt: '2026-12-20T10:00:00Z' },
      { campaign: 'something else', createdAt: '2026-12-20T10:00:00Z' },
      { campaign: undefined, createdAt: '2026-12-20T10:00:00Z' },
    ];
    const byCampaign = bucketOwnSales(leads, { timeZone: 'Asia/Dubai', campaigns });
    assert.deepEqual([...byCampaign.get('120001')], [['2026-12-21', 1], ['2026-12-20', 1]]);
  });
});

describe('buildOverview', () => {
  it('joins spend, Meta results and our sales per day', () => {
    const overview = buildOverview({
      account: ACCOUNT,
      campaigns: [
        { id: '1001', name: 'A', status: 'ACTIVE', objective: 'OUTCOME_LEADS', daily_budget: '10000', created_time: '2026-12-01T00:00:00+0400' },
        { id: '1002', name: 'Later', status: 'PAUSED', objective: 'OUTCOME_LEADS', daily_budget: '5000', created_time: '2026-12-25T00:00:00+0400' },
      ],
      adSets: [{ campaign_id: '1001', targeting: { geo_locations: { countries: ['AE'] }, age_min: 21, age_max: 55 } }],
      insights: [
        { campaign_id: '1001', date_start: '2026-12-20', spend: '80.50', actions: [{ action_type: 'lead', value: '3' }] },
        { campaign_id: '9999', date_start: '2026-12-20', spend: '10', actions: [] },
      ],
      ownSales: new Map([['1001', new Map([['2026-12-21', 2]])]]),
      from: '2026-12-20',
      to: '2026-12-21',
      countryOptions: ['Qatar'],
    });
    assert.equal(overview.campaigns.length, 1);
    const [row] = overview.campaigns;
    assert.equal(row.dailyBudget, 100);
    assert.equal(row.status, 'active');
    assert.equal(row.conversionGoal, 'leads');
    assert.equal(row.spend, 80.5);
    assert.equal(row.platformSales, 3);
    assert.equal(row.ownSales, 2);
    assert.deepEqual(row.daily.map((d) => d.date), ['2026-12-20', '2026-12-21']);
    assert.deepEqual(overview.daily.map((d) => d.date), ['2026-12-20', '2026-12-21']);
    assert.deepEqual(overview.settingsOptions.countries, ['Qatar', 'United Arab Emirates']);
  });
});

describe('validateCampaign', () => {
  const body = () => ({
    name: ' Schengen ',
    objective: 'leads',
    dailyBudget: 100,
    adSets: [
      {
        name: 'UAE',
        countries: ['United Arab Emirates'],
        ageMin: 21,
        ageMax: 55,
        placements: 'automatic',
        ads: [
          {
            name: 'Ad 1',
            destination: 'website',
            landingPage: 'https://example.com/',
            callToAction: 'learn_more',
            primaryTexts: ['Text', ' '],
            headlines: ['Headline'],
            descriptions: [],
            media: [{ kind: 'image', hash: 'a1b2c3d4e5f6a7b8' }],
          },
        ],
      },
    ],
  });

  it('cleans a valid campaign', () => {
    const plan = validateCampaign(body(), { maxDailyBudget: 500 });
    assert.equal(plan.name, 'Schengen');
    assert.equal(plan.objective, 'OUTCOME_LEADS');
    assert.deepEqual(plan.adSets[0].countryCodes, ['AE']);
    assert.deepEqual(plan.adSets[0].ads[0].primaryTexts, ['Text']);
  });

  it('rejects budgets over the cap, media not yet uploaded, and mixed destinations', () => {
    assert.throws(() => validateCampaign({ ...body(), dailyBudget: 900 }, { maxDailyBudget: 500 }), /at most 500/);
    const local = body();
    local.adSets[0].ads[0].media = [{ kind: 'image', url: 'blob:x' }];
    assert.throws(() => validateCampaign(local, { maxDailyBudget: 500 }), /Upload every image/);
    const mixed = body();
    mixed.adSets[0].ads.push({ ...mixed.adSets[0].ads[0], name: 'Ad 2', destination: 'whatsapp' });
    assert.throws(() => validateCampaign(mixed, { maxDailyBudget: 500 }), /same place/);
  });
});
