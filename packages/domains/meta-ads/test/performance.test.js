import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { buildPerformance } from '../src/performance.js';

describe('buildPerformance', () => {
  const base = {
    account: { currency: 'AED', timezone_name: 'Asia/Dubai' },
    campaign: { id: '100', name: 'Schengen', objective: 'OUTCOME_LEADS' },
    adSets: [
      { id: '200', destination_type: 'WEBSITE' },
      { id: '201', destination_type: 'WHATSAPP' },
    ],
    ads: [
      { id: '300', adset_id: '200' },
      { id: '301', adset_id: '201' },
    ],
    insights: [
      { date_start: '2026-12-21', adset_id: '200', ad_id: '300', spend: '40.5', impressions: '1000', inline_link_clicks: '20', actions: [{ action_type: 'lead', value: '3' }] },
      { date_start: '2026-12-22', adset_id: '201', ad_id: '301', spend: '9.5', impressions: '500', inline_link_clicks: '5', actions: [{ action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '2' }] },
    ],
    from: '2026-12-01',
    to: '2026-12-23',
  };

  it('adds up ads into ad sets and the campaign', () => {
    const p = buildPerformance({ ...base, leads: [] });
    const { daily, ...campaignTotals } = p.campaign;
    assert.deepEqual(campaignTotals, { spent: 50, results: 5, clicks: 25, impressions: 1500, ownSales: 0 });
    assert.equal(p.groups['200'].spent, 40.5);
    assert.equal(p.ads['301'].results, 2);
    assert.equal(p.resultLabel, 'Leads');
    assert.equal(daily.length, 23);
    assert.deepEqual(daily.slice(-3), [
      { date: '2026-12-21', spend: 40.5, platformSales: 3, ownSales: 0 },
      { date: '2026-12-22', spend: 9.5, platformSales: 2, ownSales: 0 },
      { date: '2026-12-23', spend: 0, platformSales: 0, ownSales: 0 },
    ]);
  });

  it('credits our sales to the tagged ad, and only to the campaign for WhatsApp', () => {
    const p = buildPerformance({
      ...base,
      leads: [{ campaign: '100', content: '300', createdAt: '2026-12-22T08:00:00Z' }, { campaign: '100', createdAt: '2026-12-22T08:00:00Z' }, { campaign: 'Schengen', createdAt: '2026-12-22T08:00:00Z' }, { campaign: '999', createdAt: '2026-12-22T08:00:00Z' }],
    });
    assert.equal(p.campaign.ownSales, 3);
    assert.equal(p.groups['200'].ownSales, 1);
    assert.equal(p.ads['300'].ownSales, 1);
    assert.equal(p.groups['201'].ownSales, null);
    assert.equal(p.ads['301'].ownSales, null);
    assert.equal(p.campaign.daily.find((d) => d.date === '2026-12-22').ownSales, 3);
    assert.equal(p.groups['201'].daily[0].ownSales, null);
  });
});
