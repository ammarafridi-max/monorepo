const GRAPH_URL = 'https://graph.facebook.com/v23.0';
const TIMEOUT_MS = 30000;
const UPLOAD_TIMEOUT_MS = 180000;

const CAMPAIGN_FIELDS = [
  'id', 'name', 'status', 'effective_status', 'objective', 'daily_budget', 'lifetime_budget',
  'bid_strategy', 'created_time', 'stop_time',
].join(',');

const AD_SET_FIELDS = [
  'id', 'name', 'campaign_id', 'status', 'effective_status', 'targeting', 'end_time', 'bid_amount',
  'daily_budget', 'optimization_goal', 'destination_type',
].join(',');

const LIVE_STATUSES = JSON.stringify(['ACTIVE', 'PAUSED', 'IN_PROCESS', 'WITH_ISSUES']);

function encodeParams(params = {}) {
  const out = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    out.append(key, value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value));
  }
  return out;
}

export class MetaAdsError extends Error {
  constructor(message, { httpStatus, code, subcode, traceId } = {}) {
    super(message);
    this.httpStatus = httpStatus;
    this.code = code;
    this.subcode = subcode;
    this.traceId = traceId;
  }
}

export function createMetaAdsClient({ accessToken, adAccountId, logger } = {}) {
  const account = adAccountId && !String(adAccountId).startsWith('act_') ? `act_${adAccountId}` : adAccountId;
  const isConfigured = () => Boolean(accessToken && account);

  const send = async (method, path, { query, params, form, timeout = TIMEOUT_MS } = {}) => {
    const qs = encodeParams(query).toString();
    const url = `${GRAPH_URL}/${path}${qs ? `?${qs}` : ''}`;
    const body = form ?? (params ? encodeParams(params) : undefined);
    const res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${accessToken}` },
      body,
      signal: AbortSignal.timeout(timeout),
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
    if (!res.ok || json?.error) {
      const err = json?.error ?? {};
      const message = err.error_user_msg || err.message || `HTTP ${res.status}`;
      logger?.warn('[meta-ads] request failed', {
        method, path, status: res.status, code: err.code, subcode: err.error_subcode, traceId: err.fbtrace_id, message,
      });
      throw new MetaAdsError(message, { httpStatus: res.status, code: err.code, subcode: err.error_subcode, traceId: err.fbtrace_id });
    }
    return json;
  };

  const listAll = async (path, query = {}) => {
    const items = [];
    let after;
    do {
      const page = await send('GET', path, { query: { ...query, limit: 200, after } });
      items.push(...(page?.data ?? []));
      after = page?.paging?.next ? page.paging.cursors?.after : undefined;
    } while (after);
    return items;
  };

  const upload = (edge, field, { blob, filename }) => {
    const form = new FormData();
    form.append(field, blob, filename);
    return send('POST', `${account}/${edge}`, { form, timeout: UPLOAD_TIMEOUT_MS });
  };

  return {
    isConfigured,
    getAccount: () => send('GET', account, { query: { fields: 'name,currency,timezone_name,account_status' } }),
    listCampaigns: () => listAll(`${account}/campaigns`, { fields: CAMPAIGN_FIELDS, effective_status: LIVE_STATUSES }),
    getCampaign: (id) => send('GET', id, { query: { fields: CAMPAIGN_FIELDS } }),
    listAdSets: () => listAll(`${account}/adsets`, { fields: AD_SET_FIELDS, effective_status: LIVE_STATUSES }),
    listCampaignAdSets: (campaignId) => listAll(`${campaignId}/adsets`, { fields: AD_SET_FIELDS }),
    getDailyInsights: ({ since, until }) =>
      listAll(`${account}/insights`, {
        level: 'campaign',
        time_increment: 1,
        fields: 'campaign_id,spend,actions,date_start',
        ...(since ? { time_range: { since, until } } : { date_preset: 'maximum' }),
      }),
    getObjectInsights: (objectId, { level, since, until }) =>
      listAll(`${objectId}/insights`, {
        level,
        time_increment: 1,
        fields: 'adset_id,ad_id,spend,impressions,inline_link_clicks,actions,date_start',
        ...(since ? { time_range: { since, until } } : { date_preset: 'maximum' }),
      }),
    createCampaign: (params) => send('POST', `${account}/campaigns`, { params }),
    createAdSet: (params) => send('POST', `${account}/adsets`, { params }),
    createCreative: (params) => send('POST', `${account}/adcreatives`, { params }),
    createAd: (params) => send('POST', `${account}/ads`, { params }),
    update: (id, params) => send('POST', id, { params }),
    remove: (id) => send('DELETE', id),
    uploadImage: (file) => upload('adimages', 'filename', file),
    uploadVideo: (file) => upload('advideos', 'source', file),
    getVideo: (id) => send('GET', id, { query: { fields: 'status,picture' } }),
    listCampaignAds: (campaignId) =>
      listAll(`${campaignId}/ads`, {
        fields: 'id,name,status,effective_status,adset_id,creative{id,asset_feed_spec,object_story_spec,url_tags}',
      }),
    getImages: (hashes) =>
      hashes.length
        ? send('GET', `${account}/adimages`, { query: { hashes, fields: 'hash,url' } }).then((res) => res?.data ?? [])
        : Promise.resolve([]),
  };
}
