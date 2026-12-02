import { createHash } from 'node:crypto';

const COLLECT_URL = 'https://www.google-analytics.com/mp/collect';
const TIMEOUT_MS = 5000;
const MAX_BACKDATE_MS = 72 * 60 * 60 * 1000;

const CLIENT_ID = /^\d+\.\d+$/;
const SESSION_ID = /^\d+$/;

export function fallbackClientId(seed) {
  const digest = createHash('sha256').update(String(seed)).digest();
  return `${digest.readUInt32BE(0)}.${digest.readUInt32BE(4)}`;
}

function timestampMicros(occurredAt, now) {
  const at = occurredAt ? new Date(occurredAt).getTime() : NaN;
  if (!Number.isFinite(at) || at > now || now - at > MAX_BACKDATE_MS) return undefined;
  return at * 1000;
}

export function buildPurchasePayload({
  clientId,
  sessionId,
  transactionId,
  value,
  currency,
  items = [],
  occurredAt,
  now = Date.now(),
}) {
  const params = {
    transaction_id: transactionId,
    value: Number(value),
    currency,
    items,
    engagement_time_msec: 1,
  };
  if (typeof sessionId === 'string' && SESSION_ID.test(sessionId)) params.session_id = sessionId;

  return {
    client_id: typeof clientId === 'string' && CLIENT_ID.test(clientId) ? clientId : fallbackClientId(transactionId),
    timestamp_micros: timestampMicros(occurredAt, now),
    events: [{ name: 'purchase', params }],
  };
}

export function createGa4MeasurementClient({ measurementId, apiSecret, logger } = {}) {
  const isConfigured = () => Boolean(measurementId && apiSecret);

  const send = async (payload) => {
    if (!isConfigured()) return false;
    const url = `${COLLECT_URL}?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(apiSecret)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      logger?.warn('[ga4-measurement] event rejected', { status: res.status });
      throw new Error(`HTTP ${res.status}`);
    }
    return true;
  };

  const trackPurchase = (purchase) => {
    const value = Number(purchase?.value);
    if (!purchase?.transactionId || !purchase?.currency || !Number.isFinite(value) || value <= 0) return Promise.resolve(false);
    return send(buildPurchasePayload(purchase));
  };

  return { isConfigured, trackPurchase };
}
