import { randomUUID } from 'node:crypto';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API_URL = 'https://gmail.googleapis.com/gmail/v1/users';
const UPLOAD_URL = 'https://gmail.googleapis.com/upload/gmail/v1/users';

const parseBody = async (res) => {
  const text = await res.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch { return { raw: text }; }
};

const failure = (res, json, fallback) => {
  const detail = json?.error?.message ?? json?.error_description ?? (typeof json?.error === 'string' ? json.error : null) ?? fallback;
  const error = new Error(detail);
  error.httpStatus = res.status;
  return error;
};

export function createGmailClient({ clientId, clientSecret, refreshToken, mailbox, logger, timeoutMs, fetchImpl = fetch } = {}) {
  const userUrl = `${API_URL}/${encodeURIComponent(mailbox ?? '')}`;
  const uploadUrl = `${UPLOAD_URL}/${encodeURIComponent(mailbox ?? '')}`;
  const signal = () => (timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {});
  let cached = null;
  let refreshing = null;

  const refresh = async () => {
    const res = await fetchImpl(TOKEN_URL, {
      method: 'POST',
      ...signal(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token',
      }).toString(),
    });
    const json = await parseBody(res);
    if (!res.ok || !json?.access_token) {
      logger?.warn('[gmail] token refresh failed', { status: res.status });
      throw failure(res, json, `HTTP ${res.status}`);
    }
    cached = { token: json.access_token, expiresAt: Date.now() + Number(json.expires_in ?? 0) * 1000 };
    return cached.token;
  };

  const accessToken = async () => {
    if (cached && cached.expiresAt - Date.now() > 60_000) return cached.token;
    refreshing ??= refresh().finally(() => { refreshing = null; });
    return refreshing;
  };

  const request = async (action, method, path, { query, body, base = userUrl, payload, contentType } = {}) => {
    const url = new URL(`${base}/${path}`);
    for (const [key, value] of Object.entries(query ?? {})) {
      for (const item of [].concat(value ?? [])) url.searchParams.append(key, String(item));
    }
    const res = await fetchImpl(url.toString(), {
      method,
      ...signal(),
      headers: {
        Authorization: `Bearer ${await accessToken()}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(payload ? { 'Content-Type': contentType } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      ...(payload ? { body: payload } : {}),
    });
    const json = await parseBody(res);
    if (!res.ok) {
      logger?.warn('[gmail] request failed', { action, status: res.status });
      throw failure(res, json, `HTTP ${res.status}`);
    }
    return json ?? {};
  };

  return {
    mailbox,
    async getProfile() {
      const json = await request('getProfile', 'GET', 'profile');
      return { emailAddress: json.emailAddress, historyId: String(json.historyId) };
    },
    async watch({ topicName }) {
      const json = await request('watch', 'POST', 'watch', {
        body: { topicName, labelIds: ['INBOX'], labelFilterBehavior: 'include' },
      });
      return { historyId: String(json.historyId), expiration: new Date(Number(json.expiration)) };
    },
    async history({ startHistoryId, pageToken }) {
      const json = await request('history', 'GET', 'history', {
        query: { startHistoryId, pageToken, historyTypes: ['messageAdded', 'labelAdded', 'labelRemoved'] },
      });
      return { history: json.history ?? [], historyId: json.historyId, nextPageToken: json.nextPageToken };
    },
    async listThreads({ labelIds, pageToken } = {}) {
      const json = await request('listThreads', 'GET', 'threads', { query: { labelIds, pageToken } });
      return { threads: json.threads ?? [], nextPageToken: json.nextPageToken };
    },
    getThread(id) {
      return request('getThread', 'GET', `threads/${encodeURIComponent(id)}`, { query: { format: 'full' } });
    },
    async getAttachment({ messageId, attachmentId }) {
      const json = await request('getAttachment', 'GET',
        `messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`);
      return Buffer.from(json.data ?? '', 'base64url');
    },
    async modifyThread({ id, addLabelIds = [], removeLabelIds = [] }) {
      await request('modifyThread', 'POST', `threads/${encodeURIComponent(id)}/modify`, { body: { addLabelIds, removeLabelIds } });
    },
    async send({ raw, threadId }) {
      const boundary = `send-${randomUUID()}`;
      const payload = Buffer.concat([
        Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(threadId ? { threadId } : {})}\r\n`),
        Buffer.from(`--${boundary}\r\nContent-Type: message/rfc822\r\n\r\n`),
        Buffer.from(raw, 'base64url'),
        Buffer.from(`\r\n--${boundary}--`),
      ]);
      const json = await request('send', 'POST', 'messages/send', {
        base: uploadUrl, query: { uploadType: 'multipart' }, payload, contentType: `multipart/related; boundary=${boundary}`,
      });
      return { id: json.id, threadId: json.threadId };
    },
    async findByMessageId(messageId) {
      const json = await request('findByMessageId', 'GET', 'messages', {
        query: { q: `rfc822msgid:${messageId}`, includeSpamTrash: 'true', maxResults: 1 },
      });
      return json.messages?.[0]?.id ?? null;
    },
  };
}
