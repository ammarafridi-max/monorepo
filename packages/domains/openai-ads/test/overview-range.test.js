import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { createOpenAIAdsService } from '../src/service.js';

function serviceWithRanges() {
  const ranges = [];
  const adsClient = {
    isConfigured: () => true,
    getAccount: async () => ({ currency_code: 'AED', timezone: 'Asia/Dubai' }),
    listCampaigns: async () => [{ id: 'c1', name: 'One', status: 'active' }],
    listAdGroups: async () => [],
    listAdsInGroup: async () => [],
    getCampaignDelivery: async (range) => { ranges.push(range); return { data: [] }; },
    getCampaignConversions: async () => ({ data: [] }),
  };
  return { service: createOpenAIAdsService({ adsClient }), ranges };
}

describe('getOverview range', () => {
  it('uses an explicit from and to when both are valid', async () => {
    const { service, ranges } = serviceWithRanges();
    const overview = await service.getOverview({ from: '2026-01-01', to: '2026-01-10' });
    assert.deepEqual(ranges[0], { since: '2026-01-01', until: '2026-01-10' });
    assert.equal(overview.range.days, 10);
  });

  it('falls back to the day presets when the range is not valid', async () => {
    const { service, ranges } = serviceWithRanges();
    const overview = await service.getOverview({ days: 7, from: '2026-02-10', to: '2026-02-01' });
    assert.equal(overview.range.days, 7);
    assert.equal(ranges[0].until > ranges[0].since, true);
  });
});
