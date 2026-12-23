import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { createMetaAdsService } from '../src/service.js';

const BODY = {
  name: 'Schengen',
  objective: 'leads',
  dailyBudget: 100,
  adSets: [
    {
      name: 'UAE',
      countries: ['United Arab Emirates'],
      ads: [
        {
          name: 'Ad 1',
          destination: 'website',
          landingPage: 'https://example.com/',
          primaryTexts: ['Text'],
          headlines: ['Headline'],
          descriptions: [],
          media: [{ kind: 'image', hash: 'a1b2c3d4e5f6a7b8' }],
        },
      ],
    },
  ],
};

function stub({ adFails = false, removeFails = false } = {}) {
  const calls = [];
  const adsClient = {
    isConfigured: () => true,
    getAccount: async () => ({ currency: 'AED', timezone_name: 'Asia/Dubai' }),
    createCampaign: async (p) => { calls.push(['campaign', p.status, p.daily_budget]); return { id: '111111' }; },
    createAdSet: async (p) => { calls.push(['adset', p.status, p.campaign_id]); return { id: '222222' }; },
    createCreative: async () => { calls.push(['creative']); return { id: '333333' }; },
    createAd: async (p) => {
      calls.push(['ad', p.status]);
      if (adFails) throw new Error('Ad rejected');
      return { id: '444444' };
    },
    remove: async (id) => {
      calls.push(['remove', id]);
      if (removeFails) throw new Error('nope');
    },
    update: async (id, params) => { calls.push(['update', id, params]); },
  };
  const service = createMetaAdsService({ adsClient, pixelId: 'px', pageId: 'pg' });
  return { service, calls };
}

describe('createCampaign', () => {
  it('creates the campaign paused and its ad sets and ads ready to run', async () => {
    const { service, calls } = stub();
    assert.deepEqual(await service.createCampaign(BODY, 'me'), { id: '111111' });
    assert.deepEqual(calls, [
      ['campaign', 'PAUSED', 10000],
      ['adset', 'ACTIVE', '111111'],
      ['creative'],
      ['ad', 'ACTIVE'],
    ]);
  });

  it('removes the campaign and creatives when a later step fails', async () => {
    const { service, calls } = stub({ adFails: true });
    await assert.rejects(service.createCampaign(BODY, 'me'), (err) => err.statusCode === 502 && /Ad rejected/.test(err.message) && !/left/.test(err.message));
    assert.deepEqual(calls.filter((c) => c[0] === 'remove'), [['remove', '111111'], ['remove', '333333']]);
  });

  it('says when cleanup could not finish', async () => {
    const { service } = stub({ adFails: true, removeFails: true });
    await assert.rejects(service.createCampaign(BODY, 'me'), /left in Ads Manager/);
  });

  it('refuses the same campaign twice at once', async () => {
    const { service } = stub();
    const results = await Promise.allSettled([service.createCampaign(BODY, 'me'), service.createCampaign(BODY, 'me')]);
    assert.deepEqual(results.map((r) => r.status).sort(), ['fulfilled', 'rejected']);
    assert.equal(results.find((r) => r.status === 'rejected').reason.statusCode, 409);
  });
});

describe('status and deletion', () => {
  it('only sends ACTIVE, PAUSED or DELETED for a numeric id', async () => {
    const { service, calls } = stub();
    await service.setStatus('111111', 'active', 'me');
    await service.remove('111111', 'me');
    await assert.rejects(service.setStatus('abc', 'active', 'me'), /Invalid ID/);
    await assert.rejects(service.setStatus('111111', 'archived', 'me'), /Invalid status/);
    assert.deepEqual(calls, [['update', '111111', { status: 'ACTIVE' }], ['update', '111111', { status: 'DELETED' }]]);
  });
});
