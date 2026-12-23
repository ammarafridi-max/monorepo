import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { buildPerformance } from '../src/performance.js';

const metrics = (cost, conversions, clicks, impressions) => ({ costMicros: String(cost * 1e6), conversions, clicks: String(clicks), impressions: String(impressions) });

describe('buildPerformance', () => {
  const base = {
    customer: { currencyCode: 'AED', timeZone: 'Asia/Dubai' },
    groupRows: [
      { adGroup: { id: '20' }, metrics: metrics(30, 2.5, 40, 900) },
      { adGroup: { id: '21' }, metrics: metrics(10, 1, 10, 100) },
    ],
    adRows: [{ adGroup: { id: '20' }, adGroupAd: { ad: { id: '31' } }, metrics: metrics(30, 2.5, 40, 900) }],
    from: null,
    to: '2026-12-23',
  };

  it('counts conversions for conversion bidding and clicks for click bidding', () => {
    const conversions = buildPerformance({ ...base, campaignRow: { campaign: { id: '10', name: 'C', biddingStrategyType: 'MAXIMIZE_CONVERSIONS' } }, leads: [], clicks: new Map() });
    const { daily, ...campaignTotals } = conversions.campaign;
    assert.deepEqual(campaignTotals, { spent: 40, results: 3.5, clicks: 50, impressions: 1000, ownSales: 0 });
    assert.equal(conversions.resultLabel, 'Conversions');
    assert.equal(conversions.ads['31'].ownSales, null);
    const clicks = buildPerformance({ ...base, campaignRow: { campaign: { id: '10', name: 'C', biddingStrategyType: 'TARGET_SPEND' } }, leads: [], clicks: new Map() });
    assert.equal(clicks.campaign.results, 50);
    assert.equal(clicks.resultLabel, 'Clicks');
  });

  it('credits our sales to the ad group the click came from', () => {
    const p = buildPerformance({
      ...base,
      campaignRow: { campaign: { id: '10', name: 'C', biddingStrategyType: 'MAXIMIZE_CONVERSIONS' } },
      leads: [{ campaign: '10', gclid: 'g1', createdAt: '2026-12-22T08:00:00Z' }, { campaign: '10', createdAt: '2026-12-22T08:00:00Z' }, { gclid: 'g2', createdAt: '2026-12-22T08:00:00Z' }, { gclid: 'g3', createdAt: '2026-12-22T08:00:00Z' }],
      clicks: new Map([
        ['g1', { campaignId: '10', adGroupId: '21' }],
        ['g2', { campaignId: '10', adGroupId: '20' }],
        ['g3', { campaignId: '99', adGroupId: '90' }],
      ]),
    });
    assert.equal(p.campaign.ownSales, 3);
    assert.equal(p.groups['21'].ownSales, 1);
    assert.equal(p.groups['20'].ownSales, 1);
  });
});
