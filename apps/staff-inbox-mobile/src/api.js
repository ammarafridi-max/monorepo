export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function createApi({
  origin, prefix = '/api/staff-inbox', token, getToken, onExpired, whole = false, fetchImpl = fetch,
}) {
  return async (path, { method = 'GET', body } = {}) => {
    if (!origin) throw new ApiError('Set the API URL for this organization in this build.');
    const bearer = token ?? (getToken ? await getToken() : null);
    const upload = typeof FormData !== 'undefined' && body instanceof FormData;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), upload ? 90_000 : 25_000);
    let response;
    try {
      response = await fetchImpl(`${origin.replace(/\/$/, '')}${prefix}${path}`, {
        method,
        credentials: 'omit',
        headers: {
          Accept: 'application/json',
          ...(bearer && { Authorization: `Bearer ${bearer}` }),
          ...(body !== undefined && !upload && { 'Content-Type': 'application/json' }),
        },
        body: body === undefined || upload ? body : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw new ApiError('Could not reach the server. Check your connection.');
    } finally {
      clearTimeout(timeout);
    }
    if (response.status === 401 && bearer) onExpired?.(bearer);
    if (response.status === 204) return null;
    const result = await response.json().catch(() => null);
    const succeeded = response.ok && (whole ? result !== null : result?.status === 'success');
    if (!succeeded) {
      const message = response.status === 429 ? 'Too many attempts. Try again shortly.' :
        response.status >= 500 && response.status !== 502 ? 'The server is temporarily unavailable.' : result?.message;
      throw new ApiError(message || 'The request could not be completed.', response.status);
    }
    return whole ? result : result.data;
  };
}

export function createOrganizationApi({ origin, organization, hubApi, fetchImpl }) {
  let pass = null;
  const passToken = async () => {
    if (!pass || Date.parse(pass.expiresAt) - Date.now() < 60_000) {
      pass = await hubApi('/organization-token', { method: 'POST', body: { organization } });
    }
    return pass.token;
  };
  const call = createApi({ origin, prefix: '/api', getToken: passToken, whole: true, fetchImpl });
  const api = async (path, options) => {
    try {
      return await call(path, options);
    } catch (err) {
      if (err.status !== 401 || !pass) throw err;
      pass = null;
      return call(path, options);
    }
  };
  api.passToken = passToken;
  api.origin = origin;
  return api;
}

export function pagePath(path, { cursor } = {}) {
  return cursor ? `${path}${path.includes('?') ? '&' : '?'}cursor=${encodeURIComponent(cursor)}` : path;
}

export function createReplyRequestId(crypto = globalThis.crypto) {
  if (typeof crypto?.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (slot) => {
    const digit = Math.floor(Math.random() * 16);
    return (slot === 'x' ? digit : (digit & 3) | 8).toString(16);
  });
}

export function notificationThread(data) {
  return typeof data?.conversationId === 'string' && /^[a-f\d]{24}$/i.test(data.conversationId)
    ? data.conversationId : null;
}

export function notificationTarget(data) {
  const conversationId = notificationThread(data);
  if (conversationId) return { organization: 'visawadi', type: 'conversation', id: conversationId };
  const { organization, type, id } = data ?? {};
  if (typeof organization !== 'string' || !/^[a-z0-9]{2,30}$/.test(organization)) return null;
  const record = typeof type === 'string' && /^[A-Za-z]{2,30}$/.test(type) && typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
  return record ? { organization, type, id } : { organization, type: null, id: null };
}

export function withQuery(path, params) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return query ? `${path}?${query}` : path;
}

export function countedPageOf(result) {
  const items = (result?.data ?? []).map((item) => ({ ...item, id: String(item.sessionId ?? item._id) }));
  const page = Number(result?.page) || 1;
  const limit = Number(result?.limit) || items.length;
  const total = Number(result?.total) || items.length;
  return { items, total, nextPage: limit > 0 && page * limit < total ? page + 1 : null };
}
