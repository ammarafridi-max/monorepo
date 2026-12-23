import { apiFetch } from './apiClient.js';

const URL = '/api/meta-ads';

const postJson = (path, body) =>
  apiFetch(`${URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });

const campaignPath = (id, action) => `/campaigns/${encodeURIComponent(id)}/${action}`;

export function getMetaAdsOverviewApi({ from, to }) {
  const qs = new URLSearchParams({ to, ...(from ? { from } : {}) });
  return apiFetch(`${URL}/overview?${qs}`);
}

export const createMetaCampaignApi = (body) => postJson('/campaigns', body);
export const setMetaCampaignStatusApi = (id, status) => postJson(campaignPath(id, 'status'), { status });
export const renameMetaCampaignApi = (id, name) => postJson(campaignPath(id, 'rename'), { name });
export const updateMetaCampaignSettingsApi = (id, changes) => postJson(campaignPath(id, 'settings'), changes);
export const deleteMetaCampaignApi = (id) => postJson(campaignPath(id, 'delete'));

export function uploadMetaMediaApi(file) {
  const form = new FormData();
  form.append('file', file);
  return apiFetch(`${URL}/media`, { method: 'POST', body: form });
}

export const metaCampaignActions = {
  rename: renameMetaCampaignApi,
  setStatus: setMetaCampaignStatusApi,
  saveSettings: updateMetaCampaignSettingsApi,
  remove: deleteMetaCampaignApi,
};

export const getMetaCampaignStructureApi = (id) => apiFetch(`${URL}/campaigns/${encodeURIComponent(id)}/structure`);
export const saveMetaCampaignApi = (id, body) => postJson(campaignPath(id, 'edit'), body);

export function getMetaCampaignPerformanceApi(id, { from, to }) {
  const qs = new URLSearchParams({ to, ...(from ? { from } : {}) });
  return apiFetch(`${URL}/campaigns/${encodeURIComponent(id)}/performance?${qs}`);
}
