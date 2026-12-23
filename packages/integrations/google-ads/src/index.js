const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API_HOST = 'https://googleads.googleapis.com';
const DEFAULT_API_VERSION = 'v26';
const TIMEOUT_MS = 30000;
const TOKEN_SKEW_MS = 60_000;

const digitsOnly = (value) => String(value ?? '').replace(/\D/g, '');

export class GoogleAdsError extends Error {
  constructor(message, { httpStatus, details } = {}) {
    super(message);
    this.httpStatus = httpStatus;
    this.details = details;
  }
}

function errorMessage(json, status) {
  const failures = (json?.error?.details ?? []).flatMap((d) => d.errors ?? []);
  const first = failures[0];
  if (first?.message) {
    const field = (first.location?.fieldPathElements ?? []).map((p) => p.fieldName).filter(Boolean).at(-1);
    const trigger = first.trigger?.stringValue;
    return [first.message, field && `(${field})`, trigger && `"${trigger}"`].filter(Boolean).join(' ');
  }
  return json?.error?.message ?? `HTTP ${status}`;
}

export function createGoogleAdsClient({
  customerId,
  loginCustomerId,
  developerToken,
  clientId,
  clientSecret,
  refreshToken,
  apiVersion = DEFAULT_API_VERSION,
  logger,
} = {}) {
  const account = digitsOnly(customerId);
  const manager = digitsOnly(loginCustomerId);
  const isConfigured = () => Boolean(account && developerToken && clientId && clientSecret && refreshToken);

  let cachedToken = null;
  let refreshing = null;

  const refreshAccessToken = async () => {
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.access_token) {
      throw new GoogleAdsError(`Google sign-in failed: ${json?.error_description ?? json?.error ?? `HTTP ${res.status}`}`, {
        httpStatus: res.status,
      });
    }
    cachedToken = { value: json.access_token, expiresAt: Date.now() + Number(json.expires_in ?? 3600) * 1000 };
    return cachedToken.value;
  };

  const accessToken = async () => {
    if (cachedToken && cachedToken.expiresAt > Date.now() + TOKEN_SKEW_MS) return cachedToken.value;
    refreshing ??= refreshAccessToken().finally(() => { refreshing = null; });
    return refreshing;
  };

  const request = async (httpMethod, method, { body, query } = {}) => {
    const qs = query ? `?${new URLSearchParams(query)}` : '';
    const res = await fetch(`${API_HOST}/${apiVersion}/customers/${account}/${method}${qs}`, {
      method: httpMethod,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        'developer-token': developerToken,
        Authorization: `Bearer ${await accessToken()}`,
        ...(manager ? { 'login-customer-id': manager } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const message = errorMessage(json, res.status);
      logger?.warn('[google-ads] request failed', { method, status: res.status, message, requestId: res.headers.get('request-id') });
      throw new GoogleAdsError(message, { httpStatus: res.status, details: json?.error?.details });
    }
    return json;
  };

  const post = (method, body) => request('POST', method, { body });

  const search = async (query) => {
    const rows = [];
    let pageToken;
    do {
      const page = await post('googleAds:search', { query, ...(pageToken ? { pageToken } : {}) });
      rows.push(...(page?.results ?? []));
      pageToken = page?.nextPageToken;
    } while (pageToken);
    return rows;
  };

  return {
    isConfigured,
    customerResource: `customers/${account}`,
    search,
    listInvoices: async ({ billingSetup, year, month }) =>
      (await request('GET', 'invoices', { query: { billingSetup, issueYear: String(year), issueMonth: month } }))?.invoices ?? [],
    mutate: (mutateOperations, { validateOnly = false } = {}) =>
      post('googleAds:mutate', { mutateOperations, ...(validateOnly ? { validateOnly: true } : {}) }),
  };
}
