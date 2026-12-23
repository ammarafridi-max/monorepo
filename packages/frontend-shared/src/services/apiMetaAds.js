import { apiFetch, rangeQuery } from './apiClient.js';

const URL = '/api/meta-ads';

const postJson = (path, body) =>
  apiFetch(`${URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });

const campaignPath = (id, action) => `/campaigns/${encodeURIComponent(id)}/${action}`;

export const getMetaAdsOverviewApi = (range) => apiFetch(`${URL}/overview?${rangeQuery(range)}`);

export const createMetaCampaignApi = (body) => postJson('/campaigns', body);

export function uploadMetaMediaApi(file) {
  const form = new FormData();
  form.append('file', file);
  return apiFetch(`${URL}/media`, { method: 'POST', body: form });
}

export const metaCampaignActions = {
  rename: (id, name) => postJson(campaignPath(id, 'rename'), { name }),
  setStatus: (id, status) => postJson(campaignPath(id, 'status'), { status }),
  saveSettings: (id, changes) => postJson(campaignPath(id, 'settings'), changes),
  remove: (id) => postJson(campaignPath(id, 'delete')),
};

export const getMetaCampaignStructureApi = (id) => apiFetch(`${URL}${campaignPath(id, 'structure')}`);
export const saveMetaCampaignApi = (id, body) => postJson(campaignPath(id, 'edit'), body);

export const getMetaCampaignPerformanceApi = (id, range) => apiFetch(`${URL}${campaignPath(id, 'performance')}?${rangeQuery(range)}`);
