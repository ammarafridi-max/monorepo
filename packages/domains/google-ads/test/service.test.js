import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  assetOperations,
  biddingFields,
  bucketOwnSales,
  buildOverview,
  campaignOperations,
  gclidLookups,
  readBidding,
  readEndDate,
  readTargeting,
} from '../src/mapping.js';
import { createGoogleAdsService, validateCampaign } from '../src/service.js';

const CUSTOMER = 'customers/1234567890';
const UAE = 'geoTargetConstants/2784';
const ENGLISH = 'languageConstants/1000';
const lookups = {
  countryResource: (name) => ({ 'united arab emirates': UAE }[name.toLowerCase()] ?? null),
  languageResource: (name) => ({ english: ENGLISH }[name.toLowerCase()] ?? null),
};

const AD = {
  landingPage: 'https://example.com/uae/',
  headlines: ['One', 'Two', 'Three'],
  descriptions: ['First description', 'Second description'],
  businessName: 'Brand',
  logo: `${CUSTOMER}/assets/55`,
  images: [`${CUSTOMER}/assets/66`],
  sitelinks: [{ text: 'Prices', url: '#price' }, { text: ' ', url: '' }],
};

const BODY = () => ({
  name: 'Schengen UAE',
  objective: 'leads',
  dailyBudget: 120,
  countries: ['United Arab Emirates'],
  languages: ['English'],
  adGroups: [{ name: 'Schengen', keywords: [{ text: 'Schengen Visa', match: 'phrase' }], ads: [AD] }],
});

describe('bidding', () => {
  it('reads the strategy into the three choices', () => {
    assert.deepEqual(readBidding({ biddingStrategyType: 'TARGET_SPEND' }), { bidding: 'clicks', targetCps: null });
    assert.deepEqual(readBidding({ biddingStrategyType: 'MAXIMIZE_CONVERSIONS', maximizeConversions: {} }), { bidding: 'conversions', targetCps: null });
    assert.deepEqual(
      readBidding({ biddingStrategyType: 'MAXIMIZE_CONVERSIONS', maximizeConversions: { targetCpaMicros: '95000000' } }),
      { bidding: 'target_cps', targetCps: 95 },
    );
  });

  it('writes a target cost per sale in micros', () => {
    assert.deepEqual(biddingFields('target_cps', 95).fields, { maximizeConversions: { targetCpaMicros: '95000000' } });
    assert.deepEqual(biddingFields('clicks').fields, { targetSpend: {} });
  });

  it('treats the far-future end date as none', () => {
    assert.equal(readEndDate('2037-12-30 23:59:59'), null);
    assert.equal(readEndDate('2027-02-01 23:59:59'), '2027-02-01');
  });
});

describe('validateCampaign', () => {
  it('cleans keywords, resolves sitelinks against the landing page and drops empty ones', () => {
    const plan = validateCampaign(BODY(), { maxDailyBudget: 500, ...lookups });
    assert.deepEqual(plan.countryResources, [UAE]);
    assert.deepEqual(plan.adGroups[0].keywords, [{ text: 'schengen visa', match: 'phrase' }]);
    assert.deepEqual(plan.adGroups[0].ads[0].sitelinks, [{ text: 'Prices', url: 'https://example.com/uae/#price' }]);
  });

  it('rejects unknown countries, missing keywords, repeated headlines and images not yet uploaded', () => {
    const opts = { maxDailyBudget: 500, ...lookups };
    assert.throws(() => validateCampaign({ ...BODY(), countries: ['Atlantis'] }, opts), /Atlantis/);
    const noKeywords = BODY();
    noKeywords.adGroups[0].keywords = [];
    assert.throws(() => validateCampaign(noKeywords, opts), /keyword/);
    const repeated = BODY();
    repeated.adGroups[0].ads = [{ ...AD, headlines: ['One', 'one', 'Two'] }];
    assert.throws(() => validateCampaign(repeated, opts), /repeats/);
    const local = BODY();
    local.adGroups[0].ads = [{ ...AD, images: ['blob:abc'] }];
    assert.throws(() => validateCampaign(local, opts), /Upload/);
  });
});

describe('campaignOperations', () => {
  it('builds one atomic request with the campaign paused and a tracked final URL', () => {
    const plan = validateCampaign(BODY(), { maxDailyBudget: 500, ...lookups });
    const { operations, campaignIndex, adGroups } = campaignOperations({
      customer: CUSTOMER,
      plan,
      countryResources: plan.countryResources,
      languageResources: plan.languageResources,
    });
    const campaign = operations[campaignIndex].campaignOperation.create;
    assert.equal(campaign.status, 'PAUSED');
    assert.equal(campaign.containsEuPoliticalAdvertising, 'DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING');
    assert.match(campaign.finalUrlSuffix, /utm_campaign=\{campaignid\}/);
    assert.equal(operations[0].campaignBudgetOperation.create.amountMicros, '120000000');
    assert.equal(campaign.campaignBudget, operations[0].campaignBudgetOperation.create.resourceName);
    assert.ok(operations[adGroups[0].index].adGroupOperation);
    const keyword = operations.find((op) => op.adGroupCriterionOperation).adGroupCriterionOperation.create.keyword;
    assert.deepEqual(keyword, { text: 'schengen visa', matchType: 'PHRASE' });
    const tempIds = operations.flatMap((op) => Object.values(op)).map((o) => o.create?.resourceName).filter(Boolean);
    assert.equal(new Set(tempIds).size, tempIds.length);
  });

  it('links the business name, logo, images and sitelinks in a second request', () => {
    const plan = validateCampaign(BODY(), { maxDailyBudget: 500, ...lookups });
    const ops = assetOperations({
      customer: CUSTOMER,
      campaign: `${CUSTOMER}/campaigns/9`,
      adGroups: [{ resourceName: `${CUSTOMER}/adGroups/8`, group: plan.adGroups[0] }],
    });
    const fieldTypes = ops.map((op) => (op.campaignAssetOperation ?? op.adGroupAssetOperation)?.create.fieldType).filter(Boolean);
    assert.deepEqual(fieldTypes, ['BUSINESS_NAME', 'BUSINESS_LOGO', 'AD_IMAGE', 'SITELINK']);
  });
});

describe('own sales', () => {
  const campaigns = [{ id: '501', name: 'Schengen UAE' }];

  it('matches by campaign tag first, then by click id', () => {
    const leads = [
      { campaign: '501', createdAt: '2026-12-20T08:00:00Z' },
      { campaign: '', gclid: 'Cj0KCQabc123xyz', createdAt: '2026-12-21T08:00:00Z' },
      { campaign: '', gclid: 'unknownclick1', createdAt: '2026-12-21T08:00:00Z' },
    ];
    const byCampaign = bucketOwnSales(leads, {
      timeZone: 'Asia/Dubai',
      campaigns,
      campaignByGclid: new Map([['Cj0KCQabc123xyz', '501']]),
    });
    assert.deepEqual([...byCampaign.get('501')], [['2026-12-20', 1], ['2026-12-21', 1]]);
  });

  it('only looks up clicks Google still keeps, on the day of the click', () => {
    const leads = [
      { gclid: 'recentclick1', clickedAt: '2026-12-19T22:00:00Z', createdAt: '2026-12-21T08:00:00Z' },
      { gclid: 'oldclick0001', createdAt: '2026-06-01T08:00:00Z' },
      { gclid: 'taggedclick1', campaign: '501', createdAt: '2026-12-21T08:00:00Z' },
    ];
    const byDate = gclidLookups(leads, { timeZone: 'Asia/Dubai', campaigns, today: '2026-12-22' });
    assert.deepEqual([...byDate], [['2026-12-20', ['recentclick1']]]);
  });
});

describe('buildOverview', () => {
  it('joins spend, Google conversions, targeting and our sales', () => {
    const targeting = readTargeting(
      [
        { campaign: { id: '501' }, campaignCriterion: { resourceName: 'c1', location: { geoTargetConstant: UAE } } },
        { campaign: { id: '501' }, campaignCriterion: { resourceName: 'c2', language: { languageConstant: ENGLISH } } },
        { campaign: { id: '501' }, campaignCriterion: { resourceName: 'c3', location: { geoTargetConstant: 'geoTargetConstants/1000001' } } },
      ],
      { countryByResource: new Map([[UAE, 'United Arab Emirates']]), languageByResource: new Map([[ENGLISH, 'English']]) },
    );
    const overview = buildOverview({
      customer: { currencyCode: 'AED', timeZone: 'Asia/Dubai' },
      campaigns: [
        {
          campaign: { id: '501', name: 'Schengen UAE', status: 'ENABLED', biddingStrategyType: 'MAXIMIZE_CONVERSIONS', startDateTime: '2026-12-01 00:00:00', endDateTime: '2037-12-30 23:59:59', networkSettings: {} },
          campaignBudget: { amountMicros: '150000000' },
        },
      ],
      metrics: [{ campaign: { id: '501' }, segments: { date: '2026-12-21' }, metrics: { costMicros: '80250000', conversions: 2.5 } }],
      targeting,
      ownSales: new Map([['501', new Map([['2026-12-21', 1]])]]),
      from: '2026-12-21',
      to: '2026-12-22',
      countryOptions: ['Qatar'],
      languageOptions: ['Arabic'],
    });
    const [row] = overview.campaigns;
    assert.equal(row.dailyBudget, 150);
    assert.equal(row.spend, 80.25);
    assert.equal(row.platformSales, 2.5);
    assert.equal(row.ownSales, 1);
    assert.deepEqual(row.countries, ['United Arab Emirates']);
    assert.deepEqual(row.languages, ['English']);
    assert.equal(row.endDate, null);
    assert.equal(row.conversionGoal, 'conversions');
    assert.deepEqual(overview.settingsOptions.countries, ['Qatar', 'United Arab Emirates']);
  });
});

function stub({ extrasFail = false } = {}) {
  const calls = [];
  const adsClient = {
    isConfigured: () => true,
    customerResource: CUSTOMER,
    search: async (query) => {
      if (query.includes('geo_target_constant')) {
        return [{ geoTargetConstant: { resourceName: UAE, name: 'United Arab Emirates' } }];
      }
      if (query.includes('language_constant')) return [{ languageConstant: { resourceName: ENGLISH, name: 'English' } }];
      return [];
    },
    mutate: async (operations) => {
      calls.push(operations);
      if (calls.length === 1) {
        return {
          mutateOperationResponses: operations.map((op) =>
            op.campaignOperation
              ? { campaignResult: { resourceName: `${CUSTOMER}/campaigns/777` } }
              : op.adGroupOperation
                ? { adGroupResult: { resourceName: `${CUSTOMER}/adGroups/888` } }
                : {},
          ),
        };
      }
      if (extrasFail) throw new Error('Not eligible for images');
      return { mutateOperationResponses: [] };
    },
  };
  return { service: createGoogleAdsService({ adsClient }), calls };
}

describe('createCampaign', () => {
  it('creates the campaign, then links assets to the real ad group', async () => {
    const { service, calls } = stub();
    assert.deepEqual(await service.createCampaign(BODY(), 'me'), { id: '777' });
    assert.equal(calls.length, 2);
    const imageLink = calls[1].find((op) => op.adGroupAssetOperation?.create.fieldType === 'AD_IMAGE');
    assert.equal(imageLink.adGroupAssetOperation.create.adGroup, `${CUSTOMER}/adGroups/888`);
  });

  it('keeps the campaign and warns when Google refuses the extras', async () => {
    const { service } = stub({ extrasFail: true });
    const result = await service.createCampaign(BODY(), 'me');
    assert.equal(result.id, '777');
    assert.match(result.warning, /Not eligible for images/);
  });
});
