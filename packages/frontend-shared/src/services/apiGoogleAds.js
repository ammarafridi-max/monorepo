import { apiFetch, rangeQuery } from './apiClient.js';

const URL = '/api/google-ads';

const postJson = (path, body) =>
  apiFetch(`${URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });

const campaignPath = (id, action) => `/campaigns/${encodeURIComponent(id)}/${action}`;

export const getGoogleAdsOverviewApi = (range) => apiFetch(`${URL}/overview?${rangeQuery(range)}`);

export const createGoogleCampaignApi = (body) => postJson('/campaigns', body);

export function uploadGoogleImageApi(file) {
  const form = new FormData();
  form.append('file', file);
  return apiFetch(`${URL}/images`, { method: 'POST', body: form });
}

export const googleCampaignActions = {
  rename: (id, name) => postJson(campaignPath(id, 'rename'), { name }),
  setStatus: (id, status) => postJson(campaignPath(id, 'status'), { status }),
  saveSettings: (id, changes) => postJson(campaignPath(id, 'settings'), changes),
  remove: (id) => postJson(campaignPath(id, 'delete')),
};

export const getGoogleCampaignStructureApi = (id) => apiFetch(`${URL}${campaignPath(id, 'structure')}`);
export const saveGoogleCampaignApi = (id, body) => postJson(campaignPath(id, 'edit'), body);

export const getGoogleCampaignPerformanceApi = (id, range) => apiFetch(`${URL}${campaignPath(id, 'performance')}?${rangeQuery(range)}`);
export const getGoogleSearchTermsApi = (id, range) => apiFetch(`${URL}${campaignPath(id, 'search-terms')}?${rangeQuery(range)}`);
export const getGoogleKeywordStatsApi = (id, range) => apiFetch(`${URL}${campaignPath(id, 'keywords')}?${rangeQuery(range)}`);
export const excludeGoogleSearchApi = (id, keyword) => postJson(campaignPath(id, 'exclude'), keyword);

export const getGoogleNegativesApi = () => apiFetch(`${URL}/negative-keywords`);

export const googleNegativeActions = {
  createList: (name) => postJson('/negative-keywords/lists', { name }),
  saveList: (id, body) => postJson(`/negative-keywords/lists/${encodeURIComponent(id)}`, body),
  deleteList: (id) => postJson(`/negative-keywords/lists/${encodeURIComponent(id)}/delete`),
  saveCampaign: (id, keywords) => postJson(`/negative-keywords/campaigns/${encodeURIComponent(id)}`, { keywords }),
};

export const getGoogleBillingApi = () => apiFetch(`${URL}/billing`);
