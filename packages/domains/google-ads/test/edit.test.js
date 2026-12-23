import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { createGoogleAdsService } from '../src/service.js';
import { buildStructure } from '../src/structure.js';

const CUSTOMER = 'customers/1234567890';
const UAE = 'geoTargetConstants/2784';
const ENGLISH = 'languageConstants/1000';

const RSA = (id, headlines, status = 'ENABLED') => ({
  adGroup: { id: '20' },
  adGroupAd: {
    resourceName: `${CUSTOMER}/adGroupAds/20~${id}`,
    status,
    ad: {
      id,
      type: 'RESPONSIVE_SEARCH_AD',
      finalUrls: ['https://example.com/uae/'],
      responsiveSearchAd: { headlines: headlines.map((text) => ({ text })), descriptions: [{ text: 'First description' }, { text: 'Second description' }] },
    },
  },
});

const ROWS = {
  campaign: [
    {
      campaign: { id: '10', name: 'Schengen', status: 'ENABLED', biddingStrategyType: 'MAXIMIZE_CONVERSIONS', maximizeConversions: {} },
      campaignBudget: { resourceName: `${CUSTOMER}/campaignBudgets/5`, amountMicros: '100000000', explicitlyShared: false },
    },
  ],
  campaign_criterion: [
    { campaign: { id: '10' }, campaignCriterion: { resourceName: 'crit-uae', location: { geoTargetConstant: UAE } } },
    { campaign: { id: '10' }, campaignCriterion: { resourceName: 'crit-en', language: { languageConstant: ENGLISH } } },
  ],
  ad_group: [{ adGroup: { id: '20', name: 'Schengen', status: 'ENABLED' } }],
  ad_group_criterion: [
    { adGroup: { id: '20' }, adGroupCriterion: { resourceName: 'kw-1', keyword: { text: 'schengen visa', matchType: 'PHRASE' } } },
    { adGroup: { id: '20' }, adGroupCriterion: { resourceName: 'kw-2', keyword: { text: 'visa help', matchType: 'BROAD' } } },
  ],
  ad_group_ad: [RSA('31', ['One', 'Two', 'Three']), RSA('32', ['Four', 'Five', 'Six'])],
  campaign_asset: [
    { campaignAsset: { resourceName: 'link-name', fieldType: 'BUSINESS_NAME' }, asset: { resourceName: `${CUSTOMER}/assets/1`, textAsset: { text: 'Brand' } } },
  ],
  ad_group_asset: [
    {
      adGroup: { id: '20' },
      adGroupAsset: { resourceName: 'link-site', fieldType: 'SITELINK' },
      asset: { resourceName: `${CUSTOMER}/assets/2`, sitelinkAsset: { linkText: 'Prices' }, finalUrls: ['https://example.com/uae/#price'] },
    },
  ],
};

function stub() {
  const mutations = [];
  const adsClient = {
    isConfigured: () => true,
    customerResource: CUSTOMER,
    search: async (query) => {
      const from = /FROM (\w+)/.exec(query)[1];
      if (from === 'geo_target_constant') return [{ geoTargetConstant: { resourceName: UAE, name: 'United Arab Emirates' } }];
      if (from === 'language_constant') return [{ languageConstant: { resourceName: ENGLISH, name: 'English' } }];
      return ROWS[from] ?? [];
    },
    mutate: async (ops) => {
      mutations.push(ops);
      return { mutateOperationResponses: ops.map((op) => (op.adGroupOperation?.create ? { adGroupResult: { resourceName: `${CUSTOMER}/adGroups/99` } } : {})) };
    },
  };
  return { service: createGoogleAdsService({ adsClient }), mutations };
}

describe('getStructure', () => {
  it('reads groups, keywords, ads and the assets the editor shows', async () => {
    const { service } = stub();
    const structure = await service.getStructure('10');
    assert.equal(structure.dailyBudget, 100);
    assert.deepEqual(structure.countries, ['United Arab Emirates']);
    const [group] = structure.adGroups;
    assert.deepEqual(group.keywords, [{ text: 'schengen visa', match: 'phrase' }, { text: 'visa help', match: 'broad' }]);
    assert.equal(group.ads.length, 2);
    assert.deepEqual(group.ads[0].sitelinks, [{ text: 'Prices', url: 'https://example.com/uae/#price' }]);
    assert.deepEqual(group.ads[1].sitelinks, []);
    assert.equal(group.ads[1].businessName, 'Brand');
  });

  it('locks ads that are not responsive search ads', () => {
    const structure = buildStructure({
      campaignRow: ROWS.campaign[0],
      targeting: null,
      groups: ROWS.ad_group,
      keywords: [],
      ads: [{ adGroup: { id: '20' }, adGroupAd: { status: 'ENABLED', ad: { id: '40', type: 'EXPANDED_TEXT_AD' } } }],
      campaignAssets: [],
      groupAssets: [],
    });
    assert.equal(structure.adGroups[0].ads[0].locked, true);
  });
});

describe('saveCampaign', () => {
  it('sends one request for the changes, then the asset links', async () => {
    const { service, mutations } = stub();
    const structure = await service.getStructure('10');
    const [group] = structure.adGroups;
    const result = await service.saveCampaign('10', {
      ...structure,
      adGroups: [
        {
          ...group,
          keywords: [{ text: 'schengen visa', match: 'exact' }, { text: 'visa help', match: 'broad' }],
          ads: [{ ...group.ads[0], headlines: ['One', 'Two', 'Changed'], sitelinks: [] }],
        },
        {
          name: 'New group',
          status: 'paused',
          keywords: [{ text: 'uk visa', match: 'phrase' }],
          ads: [{ ...group.ads[0], id: undefined, status: 'paused', images: [], sitelinks: [{ text: 'Apply', url: '#apply' }] }],
        },
      ],
      removed: { adGroups: [], ads: ['32'] },
    }, 'me');

    const [core, extras] = mutations;
    const kinds = core.map((op) => Object.keys(op)[0] + (Object.values(op)[0].remove ? ':remove' : Object.values(op)[0].create ? ':create' : ':update'));
    assert.deepEqual(kinds, [
      'adGroupAdOperation:remove',
      'adGroupCriterionOperation:remove',
      'adGroupCriterionOperation:create',
      'adOperation:update',
      'adGroupOperation:create',
      'adGroupCriterionOperation:create',
      'adGroupAdOperation:create',
    ]);
    assert.equal(core[4].adGroupOperation.create.status, 'PAUSED');
    assert.equal(core[6].adGroupAdOperation.create.status, 'PAUSED');
    assert.deepEqual(extras.map((op) => Object.keys(op)[0]), ['adGroupAssetOperation', 'assetOperation', 'adGroupAssetOperation']);
    assert.equal(extras[0].adGroupAssetOperation.remove, 'link-site');
    assert.equal(extras[2].adGroupAssetOperation.create.adGroup, `${CUSTOMER}/adGroups/99`);
    assert.equal(result.id, '10');
  });

  it('pauses the campaign and switches bidding when the objective moves to traffic', async () => {
    const { service, mutations } = stub();
    const structure = await service.getStructure('10');
    await service.saveCampaign('10', { ...structure, objective: 'traffic', status: 'paused', removed: { adGroups: [], ads: [] } }, 'me');
    const update = mutations[0].find((op) => op.campaignOperation).campaignOperation;
    assert.equal(update.update.status, 'PAUSED');
    assert.deepEqual(update.update.targetSpend, {});
    assert.equal(update.updateMask, 'status,targetSpend');
  });

  it('sends nothing when nothing changed', async () => {
    const { service, mutations } = stub();
    const structure = await service.getStructure('10');
    await service.saveCampaign('10', { ...structure, removed: { adGroups: [], ads: [] } }, 'me');
    assert.equal(mutations.length, 0);
  });
});

describe('reviewOf', () => {
  it('reads rejected and in review from the policy summary', async () => {
    const { reviewOf } = await import('../src/structure.js');
    assert.equal(reviewOf({ approvalStatus: 'DISAPPROVED', reviewStatus: 'REVIEWED' }), 'rejected');
    assert.equal(reviewOf({ approvalStatus: 'UNKNOWN', reviewStatus: 'REVIEW_IN_PROGRESS' }), 'in_review');
    assert.equal(reviewOf({ approvalStatus: 'APPROVED', reviewStatus: 'REVIEWED' }), 'approved');
    assert.equal(reviewOf(undefined), 'approved');
  });
});
