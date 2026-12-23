import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { cleanNegatives, createGoogleAccountService } from '../src/account.js';

const CUSTOMER = 'customers/1234567890';

function stub(rows) {
  const mutations = [];
  const adsClient = {
    isConfigured: () => true,
    customerResource: CUSTOMER,
    search: async (query) => rows[/FROM (\w+)/.exec(query)[1]] ?? [],
    mutate: async (ops) => {
      mutations.push(ops);
      return { mutateOperationResponses: [{ sharedSetResult: { resourceName: `${CUSTOMER}/sharedSets/77` } }] };
    },
    listInvoices: async () => {
      throw new Error('not on monthly invoicing');
    },
  };
  return { account: createGoogleAccountService({ adsClient }), mutations };
}

describe('negative keywords', () => {
  it('cleans, lowercases and removes repeats', () => {
    assert.deepEqual(cleanNegatives([{ text: ' Free ', match: 'broad' }, { text: 'free', match: 'broad' }, { text: '', match: 'exact' }]), [{ text: 'free', match: 'broad' }]);
    assert.throws(() => cleanNegatives([{ text: 'jobs', match: 'nope' }]), /match type/);
  });

  it('saves a list as one request: rename, keyword diff and campaign links', async () => {
    const { account, mutations } = stub({
      shared_set: [{ sharedSet: { id: '5', name: 'Old', type: 'NEGATIVE_KEYWORDS', status: 'ENABLED' } }],
      shared_criterion: [
        { sharedSet: { id: '5' }, sharedCriterion: { resourceName: 'crit-free', keyword: { text: 'free', matchType: 'BROAD' } } },
        { sharedSet: { id: '5' }, sharedCriterion: { resourceName: 'crit-jobs', keyword: { text: 'jobs', matchType: 'PHRASE' } } },
      ],
      campaign_shared_set: [{ sharedSet: { id: '5' }, campaign: { id: '10' }, campaignSharedSet: { resourceName: 'link-10' } }],
    });
    const result = await account.saveNegativeList(
      '5',
      { name: 'Job seekers', keywords: [{ text: 'free', match: 'broad' }, { text: 'salary', match: 'exact' }], campaignIds: ['11'] },
      'me',
    );
    assert.deepEqual(mutations[0], [
      { sharedSetOperation: { update: { resourceName: `${CUSTOMER}/sharedSets/5`, name: 'Job seekers' }, updateMask: 'name' } },
      { sharedCriterionOperation: { remove: 'crit-jobs' } },
      { sharedCriterionOperation: { create: { sharedSet: `${CUSTOMER}/sharedSets/5`, keyword: { text: 'salary', matchType: 'EXACT' } } } },
      { campaignSharedSetOperation: { remove: 'link-10' } },
      { campaignSharedSetOperation: { create: { campaign: `${CUSTOMER}/campaigns/11`, sharedSet: `${CUSTOMER}/sharedSets/5` } } },
    ]);
    assert.equal(result.changes, 5);
  });

  it('excludes a search once, and does nothing when it is already excluded', async () => {
    const { account, mutations } = stub({
      campaign_criterion: [{ campaign: { id: '10' }, campaignCriterion: { resourceName: 'neg-1', keyword: { text: 'visa jobs', matchType: 'EXACT' } } }],
    });
    assert.equal((await account.addCampaignNegative('10', { text: 'Visa Jobs', match: 'exact' })).changes, 0);
    assert.equal((await account.addCampaignNegative('10', { text: 'cheap visa', match: 'exact' })).changes, 1);
    assert.deepEqual(mutations, [
      [{ campaignCriterionOperation: { create: { campaign: `${CUSTOMER}/campaigns/10`, negative: true, keyword: { text: 'cheap visa', matchType: 'EXACT' } } } }],
    ]);
  });
});

describe('billing', () => {
  it('reads the setup and explains missing invoices', async () => {
    const { account } = stub({
      customer: [{ customer: { currencyCode: 'AED', timeZone: 'Asia/Dubai' }, metrics: { costMicros: '12500000' } }],
      billing_setup: [{ billingSetup: { id: '1', resourceName: `${CUSTOMER}/billingSetups/1`, status: 'APPROVED', paymentsAccountInfo: { paymentsAccountName: 'Main' } } }],
      account_budget: [{ accountBudget: { id: '2', status: 'APPROVED', approvedSpendingLimitType: 'INFINITE', amountServedMicros: '5000000' } }],
    });
    const billing = await account.getBilling();
    assert.equal(billing.spentThisMonth, 12.5);
    assert.equal(billing.setup.paymentsAccountName, 'Main');
    assert.deepEqual(billing.budgets[0], { id: '2', name: null, status: 'approved', limit: null, served: 5, start: null, end: null });
    assert.match(billing.invoicesNote, /monthly invoicing/);
  });
});
