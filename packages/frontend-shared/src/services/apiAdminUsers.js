import { apiFetch } from './apiClient.js';

const URL = '/api/admin-users';

export async function getAdminUsersApi(params = {}) {

  const clean = Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v !== undefined && v !== null && v !== '',
    ),
  );
  const queryString = new URLSearchParams(clean).toString();
  return await apiFetch(queryString ? `${URL}?${queryString}` : URL);
}

export async function createAdminUserApi(userData) {
  return await apiFetch(URL, {
    method: 'POST',
    body: JSON.stringify(userData),
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

export async function updateAdminUserApi(username, userData) {
  return await apiFetch(`${URL}/${username}`, {
    method: 'PATCH',
    body: JSON.stringify(userData),
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

export async function setAdminUserPasswordApi(username, passwordData) {
  return await apiFetch(`${URL}/${username}/password`, {
    method: 'PATCH',
    body: JSON.stringify(passwordData),
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

export async function deleteAdminUserApi(username) {
  return await apiFetch(`${URL}/${username}`, {
    method: 'DELETE',
  });
}

export async function getAdminUserOrganizationsApi() {
  return await apiFetch(`${URL}/organizations`);
}
