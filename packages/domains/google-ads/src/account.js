import { AppError } from '@travel-suite/utils';
import { MATCH_TYPES, addDays, datePartsIn, fromMicros } from './mapping.js';

const ID = /^\d{1,20}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LIVE = "campaign.status IN ('ENABLED', 'PAUSED')";
const MATCH_KEYS = Object.fromEntries(Object.entries(MATCH_TYPES).map(([key, type]) => [type, key]));
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const TERM_STATUS = { ADDED: 'added', EXCLUDED: 'excluded', ADDED_EXCLUDED: 'excluded' };

const assertId = (id) => {
  if (!ID.test(String(id ?? ''))) throw new AppError('Invalid ID', 400);
};
const keyOf = (k) => `${k.match}:${k.text}`;
const readKeyword = (keyword) => ({ text: String(keyword?.text ?? '').toLowerCase(), match: MATCH_KEYS[keyword?.matchType] ?? 'broad' });

export function cleanNegatives(list, max = 5000) {
  const keywords = (Array.isArray(list) ? list : [])
    .map((k) => ({ text: String(k?.text ?? '').trim().toLowerCase(), match: k?.match }))
    .filter((k) => k.text);
  if (keywords.length > max) throw new AppError(`At most ${max} negative keywords`, 400);
  for (const k of keywords) {
    if (!MATCH_TYPES[k.match]) throw new AppError(`Pick a match type for "${k.text}"`, 400);
    if (k.text.length > 80 || k.text.split(/\s+/).length > 10) throw new AppError(`"${k.text}" is too long for a keyword`, 400);
  }
  return [...new Map(keywords.map((k) => [keyOf(k), k])).values()];
}

function cleanListName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) throw new AppError('Give the list a name', 400);
  if (name.length > 255) throw new AppError('The list name is too long', 400);
  return name;
}

export function keywordDiff({ wanted, existing }) {
  const wantedKeys = new Set(wanted.map(keyOf));
  const existingByKey = new Map(existing.map((e) => [keyOf(e), e]));
  return {
    create: wanted.filter((k) => !existingByKey.has(keyOf(k))),
    remove: existing.filter((e) => !wantedKeys.has(keyOf(e))).map((e) => e.resourceName),
  };
}

export function createGoogleAccountService({ adsClient, logger }) {
  const inFlight = new Set();

  const ensureConfigured = () => {
    if (!adsClient?.isConfigured?.()) throw new AppError('Google Ads is not set up for this brand', 503);
  };

  const callApi = async (fn) => {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(`Google: ${err.message}`, 502);
    }
  };

  const withLock = async (key, fn) => {
    if (inFlight.has(key)) throw new AppError('This is already being saved', 409);
    inFlight.add(key);
    try {
      return await fn();
    } finally {
      inFlight.delete(key);
    }
  };

  const customer = () => adsClient.customerResource;
  const sharedSetResource = (id) => `${customer()}/sharedSets/${id}`;
  const campaignResource = (id) => `${customer()}/campaigns/${id}`;

  const getCustomer = async () => {
    const [row] = await callApi(() => adsClient.search('SELECT customer.currency_code, customer.time_zone FROM customer'));
    if (!row?.customer) throw new AppError('Google did not return the ad account', 502);
    return row.customer;
  };

  const getNegatives = async () => {
    ensureConfigured();
    const [sets, criteria, links, campaigns, campaignNegatives] = await callApi(() =>
      Promise.all([
        adsClient.search(
          "SELECT shared_set.id, shared_set.name, shared_set.type, shared_set.status FROM shared_set WHERE shared_set.type = 'NEGATIVE_KEYWORDS' AND shared_set.status = 'ENABLED'",
        ),
        adsClient.search(
          "SELECT shared_set.id, shared_set.type, shared_set.status, shared_criterion.keyword.text, shared_criterion.keyword.match_type FROM shared_criterion WHERE shared_set.type = 'NEGATIVE_KEYWORDS' AND shared_set.status = 'ENABLED'",
        ),
        adsClient.search(
          "SELECT shared_set.id, shared_set.type, campaign.id, campaign_shared_set.status FROM campaign_shared_set WHERE shared_set.type = 'NEGATIVE_KEYWORDS' AND campaign_shared_set.status = 'ENABLED'",
        ),
        adsClient.search(`SELECT campaign.id, campaign.name, campaign.status FROM campaign WHERE ${LIVE} AND campaign.advertising_channel_type = 'SEARCH'`),
        adsClient.search(
          `SELECT campaign.id, campaign.status, campaign_criterion.type, campaign_criterion.negative, campaign_criterion.keyword.text, campaign_criterion.keyword.match_type FROM campaign_criterion WHERE campaign_criterion.type = 'KEYWORD' AND campaign_criterion.negative = TRUE AND ${LIVE}`,
        ),
      ]),
    );
    const live = new Set(campaigns.map((r) => String(r.campaign.id)));
    return {
      lists: sets.map((row) => {
        const id = String(row.sharedSet.id);
        return {
          id,
          name: row.sharedSet.name,
          keywords: criteria.filter((c) => String(c.sharedSet.id) === id).map((c) => readKeyword(c.sharedCriterion.keyword)),
          campaignIds: links.filter((l) => String(l.sharedSet.id) === id && live.has(String(l.campaign.id))).map((l) => String(l.campaign.id)),
        };
      }),
      campaigns: campaigns.map((row) => {
        const id = String(row.campaign.id);
        return {
          id,
          name: row.campaign.name,
          keywords: campaignNegatives.filter((c) => String(c.campaign.id) === id).map((c) => readKeyword(c.campaignCriterion.keyword)),
        };
      }),
    };
  };

  const createNegativeList = async (body, performer) => {
    ensureConfigured();
    const name = cleanListName(body?.name);
    const res = await callApi(() => adsClient.mutate([{ sharedSetOperation: { create: { name, type: 'NEGATIVE_KEYWORDS' } } }]));
    const resourceName = res?.mutateOperationResponses?.[0]?.sharedSetResult?.resourceName ?? '';
    logger?.info('[google-ads] negative list created', { resourceName, performer });
    return { id: resourceName.split('/').at(-1), name };
  };

  const saveNegativeList = async (id, body, performer) => {
    ensureConfigured();
    assertId(id);
    const name = cleanListName(body?.name);
    const keywords = cleanNegatives(body?.keywords);
    const campaignIds = [...new Set((Array.isArray(body?.campaignIds) ? body.campaignIds : []).map(String))];
    campaignIds.forEach(assertId);

    return withLock(`negatives:${id}`, async () => {
      const [[set], criteria, links] = await callApi(() =>
        Promise.all([
          adsClient.search(`SELECT shared_set.id, shared_set.name, shared_set.type, shared_set.status FROM shared_set WHERE shared_set.id = ${id}`),
          adsClient.search(
            `SELECT shared_set.id, shared_criterion.resource_name, shared_criterion.keyword.text, shared_criterion.keyword.match_type FROM shared_criterion WHERE shared_set.id = ${id}`,
          ),
          adsClient.search(
            `SELECT shared_set.id, campaign.id, campaign_shared_set.resource_name, campaign_shared_set.status FROM campaign_shared_set WHERE shared_set.id = ${id} AND campaign_shared_set.status = 'ENABLED'`,
          ),
        ]),
      );
      if (!set || set.sharedSet.type !== 'NEGATIVE_KEYWORDS' || set.sharedSet.status !== 'ENABLED') throw new AppError('That list no longer exists in Google', 404);

      const sharedSet = sharedSetResource(id);
      const ops = [];
      if (name !== set.sharedSet.name) ops.push({ sharedSetOperation: { update: { resourceName: sharedSet, name }, updateMask: 'name' } });
      const diff = keywordDiff({
        wanted: keywords,
        existing: criteria.map((c) => ({ ...readKeyword(c.sharedCriterion.keyword), resourceName: c.sharedCriterion.resourceName })),
      });
      for (const resourceName of diff.remove) ops.push({ sharedCriterionOperation: { remove: resourceName } });
      for (const k of diff.create) ops.push({ sharedCriterionOperation: { create: { sharedSet, keyword: { text: k.text, matchType: MATCH_TYPES[k.match] } } } });
      const linked = new Map(links.map((l) => [String(l.campaign.id), l.campaignSharedSet.resourceName]));
      for (const [campaignId, resourceName] of linked) if (!campaignIds.includes(campaignId)) ops.push({ campaignSharedSetOperation: { remove: resourceName } });
      for (const campaignId of campaignIds) {
        if (!linked.has(campaignId)) ops.push({ campaignSharedSetOperation: { create: { campaign: campaignResource(campaignId), sharedSet } } });
      }

      if (ops.length) await callApi(() => adsClient.mutate(ops));
      logger?.info('[google-ads] negative list saved', { id, performer, changes: ops.length });
      return { id, changes: ops.length };
    });
  };

  const removeNegativeList = async (id, performer) => {
    ensureConfigured();
    assertId(id);
    await callApi(() => adsClient.mutate([{ sharedSetOperation: { remove: sharedSetResource(id) } }]));
    logger?.info('[google-ads] negative list removed', { id, performer });
    return { id };
  };

  const loadCampaignNegatives = (campaignId) =>
    callApi(() =>
      adsClient.search(
        `SELECT campaign.id, campaign_criterion.resource_name, campaign_criterion.keyword.text, campaign_criterion.keyword.match_type FROM campaign_criterion WHERE campaign.id = ${campaignId} AND campaign_criterion.type = 'KEYWORD' AND campaign_criterion.negative = TRUE`,
      ),
    );

  const negativeCreate = (campaignId, k) => ({
    campaignCriterionOperation: { create: { campaign: campaignResource(campaignId), negative: true, keyword: { text: k.text, matchType: MATCH_TYPES[k.match] } } },
  });

  const saveCampaignNegatives = async (campaignId, body, performer) => {
    ensureConfigured();
    assertId(campaignId);
    const keywords = cleanNegatives(body?.keywords, 10000);
    return withLock(`campaign-negatives:${campaignId}`, async () => {
      const rows = await loadCampaignNegatives(campaignId);
      const diff = keywordDiff({
        wanted: keywords,
        existing: rows.map((r) => ({ ...readKeyword(r.campaignCriterion.keyword), resourceName: r.campaignCriterion.resourceName })),
      });
      const ops = [...diff.remove.map((resourceName) => ({ campaignCriterionOperation: { remove: resourceName } })), ...diff.create.map((k) => negativeCreate(campaignId, k))];
      if (ops.length) await callApi(() => adsClient.mutate(ops));
      logger?.info('[google-ads] campaign negatives saved', { campaignId, performer, changes: ops.length });
      return { id: campaignId, changes: ops.length };
    });
  };

  const addCampaignNegative = async (campaignId, body, performer) => {
    ensureConfigured();
    assertId(campaignId);
    const [keyword] = cleanNegatives([body]);
    if (!keyword) throw new AppError('Say which search to exclude', 400);
    return withLock(`campaign-negatives:${campaignId}`, async () => {
      const rows = await loadCampaignNegatives(campaignId);
      if (rows.some((r) => keyOf(readKeyword(r.campaignCriterion.keyword)) === keyOf(keyword))) return { id: campaignId, changes: 0 };
      await callApi(() => adsClient.mutate([negativeCreate(campaignId, keyword)]));
      logger?.info('[google-ads] search excluded', { campaignId, performer, keyword: keyword.text });
      return { id: campaignId, changes: 1 };
    });
  };

  const getSearchTerms = async (campaignId, range = {}) => {
    ensureConfigured();
    assertId(campaignId);
    const { currency, during } = await rangeOf(range);
    const rows = await callApi(() =>
      adsClient.search(
        `SELECT campaign.id, ad_group.id, ad_group.name, search_term_view.search_term, search_term_view.status, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM search_term_view WHERE campaign.id = ${campaignId} AND ${during} ORDER BY metrics.cost_micros DESC LIMIT 1000`,
      ),
    );
    return {
      currency,
      terms: rows.map((row) => ({
        term: row.searchTermView.searchTerm,
        status: TERM_STATUS[row.searchTermView.status] ?? 'none',
        adGroupId: String(row.adGroup.id),
        adGroupName: row.adGroup.name,
        impressions: Number(row.metrics?.impressions) || 0,
        clicks: Number(row.metrics?.clicks) || 0,
        spent: fromMicros(row.metrics?.costMicros) ?? 0,
        conversions: Math.round((Number(row.metrics?.conversions) || 0) * 100) / 100,
      })),
    };
  };

  const rangeOf = async ({ from, to }) => {
    const { currencyCode, timeZone } = await getCustomer();
    const today = datePartsIn(timeZone, new Date());
    const until = DATE.test(to ?? '') && to <= today ? to : today;
    const since = DATE.test(from ?? '') && from <= until ? from : addDays(until, -365);
    return { currency: currencyCode, during: `segments.date BETWEEN '${since}' AND '${until}'` };
  };

  const getKeywordStats = async (campaignId, range = {}) => {
    ensureConfigured();
    assertId(campaignId);
    const { currency, during } = await rangeOf(range);
    const rows = await callApi(() =>
      adsClient.search(
        `SELECT campaign.id, ad_group.id, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, ad_group_criterion.quality_info.quality_score, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM keyword_view WHERE campaign.id = ${campaignId} AND ${during}`,
      ),
    );
    return {
      currency,
      keywords: rows.map((row) => ({
        adGroupId: String(row.adGroup.id),
        ...readKeyword(row.adGroupCriterion.keyword),
        qualityScore: row.adGroupCriterion.qualityInfo?.qualityScore ?? null,
        impressions: Number(row.metrics?.impressions) || 0,
        clicks: Number(row.metrics?.clicks) || 0,
        spent: fromMicros(row.metrics?.costMicros) ?? 0,
        conversions: Math.round((Number(row.metrics?.conversions) || 0) * 100) / 100,
      })),
    };
  };

  const optional = async (label, fn, fallback) => {
    try {
      return await fn();
    } catch (err) {
      logger?.warn(`[google-ads] ${label} failed`, { error: err.message });
      return fallback;
    }
  };

  const getBilling = async () => {
    ensureConfigured();
    const { currencyCode, timeZone } = await getCustomer();
    const spentDuring = async (period) => {
      const rows = await adsClient.search(`SELECT metrics.cost_micros FROM customer WHERE segments.date DURING ${period}`);
      return rows.reduce((sum, r) => sum + (fromMicros(r.metrics?.costMicros) ?? 0), 0);
    };
    const [thisMonth, lastMonth, setups, budgets] = await Promise.all([
      optional('spend this month', () => spentDuring('THIS_MONTH'), null),
      optional('spend last month', () => spentDuring('LAST_MONTH'), null),
      callApi(() =>
        adsClient.search(
          'SELECT billing_setup.id, billing_setup.resource_name, billing_setup.status, billing_setup.start_date_time, billing_setup.payments_account_info.payments_account_id, billing_setup.payments_account_info.payments_account_name, billing_setup.payments_account_info.payments_profile_name FROM billing_setup',
        ),
      ),
      optional(
        'account budgets',
        () =>
          adsClient.search(
            'SELECT account_budget.id, account_budget.name, account_budget.status, account_budget.approved_spending_limit_micros, account_budget.approved_spending_limit_type, account_budget.amount_served_micros, account_budget.approved_start_date_time, account_budget.approved_end_date_time, account_budget.approved_end_time_type FROM account_budget',
          ),
        [],
      ),
    ]);

    const approved = setups.find((r) => r.billingSetup.status === 'APPROVED');
    const invoices = [];
    let invoicesNote = null;
    if (approved) {
      const today = datePartsIn(timeZone, new Date());
      const [year, month] = today.split('-').map(Number);
      for (let back = 0; back < 3; back += 1) {
        const index = (month - 1 - back + 12) % 12;
        const y = month - 1 - back < 0 ? year - 1 : year;
        try {
          const list = await adsClient.listInvoices({ billingSetup: approved.billingSetup.resourceName, year: y, month: MONTHS[index] });
          invoices.push(...list);
        } catch (err) {
          invoicesNote = 'Google only lists invoices for accounts on monthly invoicing.';
          logger?.warn('[google-ads] invoices failed', { error: err.message });
          break;
        }
      }
    }

    const date = (value) => (value ? String(value).slice(0, 10) : null);
    return {
      currency: currencyCode,
      spentThisMonth: thisMonth,
      spentLastMonth: lastMonth,
      setup: approved
        ? {
            status: 'approved',
            paymentsAccountName: approved.billingSetup.paymentsAccountInfo?.paymentsAccountName ?? null,
            paymentsAccountId: approved.billingSetup.paymentsAccountInfo?.paymentsAccountId ?? null,
            paymentsProfileName: approved.billingSetup.paymentsAccountInfo?.paymentsProfileName ?? null,
            since: date(approved.billingSetup.startDateTime),
          }
        : setups[0]
          ? { status: String(setups[0].billingSetup.status ?? 'unknown').toLowerCase() }
          : null,
      budgets: budgets
        .filter((r) => r.accountBudget.status !== 'CANCELLED')
        .map((r) => ({
          id: String(r.accountBudget.id),
          name: r.accountBudget.name ?? null,
          status: String(r.accountBudget.status ?? '').toLowerCase(),
          limit: r.accountBudget.approvedSpendingLimitType === 'INFINITE' ? null : fromMicros(r.accountBudget.approvedSpendingLimitMicros),
          served: fromMicros(r.accountBudget.amountServedMicros) ?? 0,
          start: date(r.accountBudget.approvedStartDateTime),
          end: r.accountBudget.approvedEndTimeType === 'FOREVER' ? null : date(r.accountBudget.approvedEndDateTime),
        })),
      invoices: invoices.map((inv) => ({
        id: inv.id,
        type: String(inv.type ?? '').toLowerCase(),
        issueDate: inv.issueDate ?? null,
        dueDate: inv.dueDate ?? null,
        total: fromMicros(inv.totalAmountMicros),
        currency: inv.currencyCode ?? currencyCode,
      })),
      invoicesNote: approved ? invoicesNote : null,
    };
  };

  return {
    getNegatives,
    createNegativeList,
    saveNegativeList,
    removeNegativeList,
    saveCampaignNegatives,
    addCampaignNegative,
    getSearchTerms,
    getKeywordStats,
    getBilling,
  };
}
