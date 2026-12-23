import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  buildCampaignAdsToolDefinitions,
  campaignAdsSource,
  executeCampaignAdsRead,
  isCampaignAdsTool,
  readRange,
} from '../src/campaign-ads-tools.js';
import { buildSystemPrompt } from '../src/prompt.js';
import { buildToolDefinitions, executeTool } from '../src/tools.js';

const daily = [{ date: '2026-12-01', spend: 10 }];

function metaService(calls = []) {
  return {
    getOverview: async (range) => {
      calls.push(['overview', range]);
      return {
        currency: 'AED',
        ...range,
        daily,
        settingsOptions: {},
        campaigns: [
          { id: '111', name: 'Schengen', status: 'active', spend: 300, platformSales: 6, ownSales: 4, daily },
          { id: '222', name: 'UK', status: 'paused', spend: 50.555, platformSales: 0, ownSales: null, daily },
        ],
      };
    },
    getStructure: async (id) => ({
      id,
      name: 'Schengen',
      status: 'active',
      objective: 'sales',
      dailyBudget: 40,
      countries: ['AE'],
      adSets: [
        {
          id: 's1',
          name: 'UAE residents',
          status: 'active',
          ads: [
            { id: 'a1', name: 'Card', status: 'active', review: 'approved', primaryTexts: ['Apply today'], imageUrl: 'https://cdn/x.jpg' },
            { id: 'a2', name: 'Story', status: 'active', review: 'rejected', primaryTexts: ['Visa fast'] },
          ],
        },
      ],
    }),
    getPerformance: async (id, range) => ({
      currency: 'AED',
      ...range,
      resultLabel: 'Purchases',
      campaign: { spend: 300, platformSales: 6, ownSales: 4, daily },
      groups: { s1: { spend: 300, platformSales: 6, daily } },
      ads: { a1: { spend: 200, platformSales: 5, daily } },
    }),
  };
}

function googleAccount() {
  const terms = [
    { term: 'schengen visa', spent: 40, clicks: 20, conversions: 2 },
    { term: 'free visa', spent: 25.5, clicks: 15, conversions: 0 },
    { term: 'visa jobs', spent: 10, clicks: 4, conversions: 0 },
    { term: 'visa photo', spent: 0, clicks: 0, conversions: 0 },
  ];
  return {
    getSearchTerms: async () => ({ currency: 'USD', terms }),
    getKeywordStats: async () => ({ currency: 'USD', keywords: [{ text: 'schengen visa', matchType: 'PHRASE' }] }),
    getNegatives: async () => ({ lists: [{ id: 'l1', keywords: [] }], campaigns: [] }),
    getBilling: async () => ({ currency: 'USD', thisMonth: 120 }),
  };
}

describe('readRange', () => {
  const today = '2026-12-23';

  it('defaults to the last 30 days ending today', () => {
    assert.deepEqual(readRange({}, today), { from: '2026-11-24', to: today });
  });

  it('keeps a valid range', () => {
    assert.deepEqual(readRange({ from: '2026-12-01', to: '2026-12-10' }, today), { from: '2026-12-01', to: '2026-12-10' });
  });

  it('never ends after today', () => {
    assert.equal(readRange({ to: '2027-02-01' }, today).to, today);
  });

  it('caps the range at 365 days', () => {
    assert.deepEqual(readRange({ from: '2020-01-01', to: today }, today), { from: '2025-12-24', to: today });
  });

  it('ignores a malformed or reversed start', () => {
    assert.equal(readRange({ from: 'last week', to: '2026-12-10' }, today).from, '2026-11-11');
    assert.equal(readRange({ from: '2026-12-20', to: '2026-12-10' }, today).from, '2026-11-11');
  });
});

describe('tool definitions', () => {
  const names = (defs) => defs.map((d) => d.name);

  it('offers only the connected platforms', () => {
    assert.deepEqual(names(buildCampaignAdsToolDefinitions({ meta: null, google: null })), []);
    assert.ok(names(buildCampaignAdsToolDefinitions({ meta: {}, google: null })).every((n) => n.startsWith('meta_')));
    assert.ok(names(buildCampaignAdsToolDefinitions({ meta: null, google: {} })).every((n) => n.startsWith('google_')));
  });

  it('only reads: no tool proposes or changes anything', () => {
    const all = names(buildCampaignAdsToolDefinitions({ meta: {}, google: {} }));
    assert.equal(all.length, 10);
    assert.ok(all.every(isCampaignAdsTool));
    assert.ok(all.every((n) => !n.startsWith('propose_')));
  });

  it('is left out of the assistant when the role cannot read ads', () => {
    const defs = buildToolDefinitions({ datasets: [], stripe: null, ads: null, adsWrite: false, metaAds: null, googleAds: null });
    assert.ok(!names(defs).some(isCampaignAdsTool));
  });

  it('names the source for the audit trail', () => {
    assert.equal(campaignAdsSource('meta_overview'), 'meta-ads');
    assert.equal(campaignAdsSource('google_billing'), 'google-ads');
    assert.equal(campaignAdsSource('ads_overview'), null);
  });
});

describe('meta reads', () => {
  it('summarises the overview without daily rows and with cost per sale', async () => {
    const calls = [];
    const { result, rowCount } = await executeCampaignAdsRead({
      name: 'meta_overview',
      input: { from: '2026-12-01', to: '2026-12-10' },
      meta: { service: metaService(calls) },
    });

    assert.deepEqual(calls[0], ['overview', { from: '2026-12-01', to: '2026-12-10' }]);
    assert.equal(rowCount, 2);
    assert.equal(result.source, 'meta-ads');
    assert.equal(result.daily, undefined);
    assert.equal(result.settingsOptions, undefined);
    assert.ok(result.campaigns.every((c) => c.daily === undefined));
    assert.deepEqual(result.totals, { spend: 350.56, platformSales: 6, ownSales: 4 });
    assert.equal(result.campaigns[0].costPerPlatformSale, 50);
    assert.equal(result.campaigns[0].costPerOwnSale, 75);
    assert.equal(result.campaigns[1].costPerPlatformSale, null);
    assert.equal(result.campaigns[1].ownSales, null);
  });

  it('merges a campaign with its performance and drops media', async () => {
    const { result, rowCount } = await executeCampaignAdsRead({
      name: 'meta_campaign',
      input: { campaignId: '111' },
      meta: { service: metaService() },
    });

    assert.equal(rowCount, 1);
    assert.equal(result.campaign.spend, 300);
    assert.equal(result.campaign.daily, undefined);
    const [adSet] = result.adSets;
    assert.equal(adSet.results.platformSales, 6);
    assert.equal(adSet.results.daily, undefined);
    assert.deepEqual(adSet.ads[0].primaryTexts, ['Apply today']);
    assert.equal(adSet.ads[0].imageUrl, undefined);
    assert.equal(adSet.ads[1].results, null);
  });

  it('adds the daily figures only when asked', async () => {
    const { result } = await executeCampaignAdsRead({
      name: 'meta_campaign',
      input: { campaignId: '111', byDay: true },
      meta: { service: metaService() },
    });
    assert.deepEqual(result.campaign.daily, daily);
  });

  it('rejects a campaign id that is not numeric', async () => {
    await assert.rejects(
      executeCampaignAdsRead({ name: 'meta_campaign', input: { campaignId: 'act_1/../x' }, meta: { service: metaService() } }),
      /numeric campaign id/,
    );
  });

  it('lists rejected and in-review ads', async () => {
    const { result, rowCount } = await executeCampaignAdsRead({ name: 'meta_review_issues', input: {}, meta: { service: metaService() } });
    assert.equal(result.checkedCampaigns, 2);
    assert.equal(rowCount, 2);
    assert.equal(result.rejected[0].adId, 'a2');
    assert.equal(result.rejected[0].campaignId, '111');
    assert.deepEqual(result.inReview, []);
  });
});

describe('google reads', () => {
  const google = { service: metaService(), account: googleAccount() };

  it('limits search terms and notes what was left out', async () => {
    const { result, rowCount } = await executeCampaignAdsRead({
      name: 'google_search_terms',
      input: { campaignId: '9', limit: 2 },
      google,
    });
    assert.equal(rowCount, 2);
    assert.equal(result.totalTerms, 4);
    assert.equal(result.spentOnShown, 65.5);
    assert.match(result.note, /2 terms/);
  });

  it('keeps only terms that spent without converting', async () => {
    const { result } = await executeCampaignAdsRead({
      name: 'google_search_terms',
      input: { campaignId: '9', withoutConversions: true },
      google,
    });
    assert.deepEqual(result.terms.map((t) => t.term), ['free visa', 'visa jobs']);
    assert.equal(result.note, undefined);
  });

  it('reads keywords, negatives and billing', async () => {
    const keywords = await executeCampaignAdsRead({ name: 'google_keywords', input: { campaignId: '9' }, google });
    const negatives = await executeCampaignAdsRead({ name: 'google_negatives', input: {}, google });
    const billing = await executeCampaignAdsRead({ name: 'google_billing', input: {}, google });
    assert.equal(keywords.rowCount, 1);
    assert.equal(negatives.rowCount, 1);
    assert.equal(billing.result.thisMonth, 120);
    assert.equal(billing.result.source, 'google-ads');
  });
});

describe('through executeTool', () => {
  it('records the platform as the dataset', async () => {
    const out = await executeTool({ name: 'meta_overview', input: {}, metaAds: { service: metaService() } });
    assert.equal(out.dataset, 'meta-ads');
    assert.equal(out.unmasked, false);
  });

  it('refuses a platform that is not connected', async () => {
    await assert.rejects(executeTool({ name: 'google_overview', input: {}, metaAds: { service: metaService() } }), /Google Ads is not connected/);
  });
});

describe('system prompt', () => {
  const base = { brand: { name: 'Brand' }, datasets: [], nav: [], user: { name: 'Sam', role: 'admin' }, maxToolRounds: 8 };

  it('mentions Meta and Google only when connected', () => {
    const text = (blocks) => blocks.map((block) => block.text).join('\n');
    const without = text(buildSystemPrompt(base));
    const withBoth = text(buildSystemPrompt({ ...base, metaAds: true, googleAds: true }));
    assert.ok(!without.includes('meta_overview'));
    assert.ok(withBoth.includes('meta_'));
    assert.ok(withBoth.includes('google_'));
  });
});
