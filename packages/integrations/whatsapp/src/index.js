const GRAPH_URL = 'https://graph.facebook.com/v23.0';

const parseBody = async (res) => {
  const text = await res.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch { return { raw: text }; }
};

export function createWhatsAppClient({ accessToken, phoneNumberId, wabaId, logger, timeoutMs } = {}) {
  const isConfigured = () => Boolean(accessToken && phoneNumberId);

  const request = async (action, method, url, body) => {
    const res = await fetch(url.startsWith('https://') ? url : `${GRAPH_URL}/${url}`, {
      method,
      ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const json = await parseBody(res);
    if (!res.ok) {
      const detail = json?.error?.message ?? `HTTP ${res.status}`;
      logger?.warn('[whatsapp] request failed', { action, status: res.status, detail });
      const error = new Error(detail);
      error.httpStatus = res.status;
      error.code = json?.error?.code;
      error.subcode = json?.error?.error_subcode;
      error.userMessage = json?.error?.error_user_msg ?? json?.error?.error_user_title ?? null;
      throw error;
    }
    return json;
  };

  const post = (action, body) => request(action, 'POST', `${phoneNumberId}/messages`, { messaging_product: 'whatsapp', ...body });

  const requireWaba = () => {
    if (!wabaId) throw new Error('WhatsApp business account id is not configured');
  };

  const listTemplates = async () => {
    requireWaba();
    const templates = [];
    let next = `${wabaId}/message_templates?fields=id,name,language,status,category,components,rejected_reason&limit=100`;
    for (let page = 0; next && page < 20; page += 1) {
      const json = await request('listTemplates', 'GET', next);
      templates.push(...(json?.data ?? []));
      next = json?.paging?.next ?? null;
    }
    return templates;
  };

  const createTemplate = async ({ name, language, category, components }) => {
    requireWaba();
    const json = await request('createTemplate', 'POST', `${wabaId}/message_templates`, {
      name, language, category, components,
    });
    return { id: json?.id ?? null, status: json?.status ?? 'PENDING', category: json?.category ?? category };
  };

  const sendTemplate = async ({ to, name, language, parameters = [], callbackData }) => {
    const json = await post('sendTemplate', {
      recipient_type: 'individual',
      to,
      type: 'template',
      ...(callbackData ? { biz_opaque_callback_data: callbackData } : {}),
      template: {
        name,
        language: { code: language },
        ...(parameters.length ? { components: [{ type: 'body', parameters: parameters.map((text) => ({ type: 'text', text })) }] } : {}),
      },
    });
    return { wamid: json?.messages?.[0]?.id ?? null };
  };

  const sendText = async ({ to, text, replyToWamid, callbackData }) => {
    const json = await post('sendText', {
      recipient_type: 'individual',
      to,
      type: 'text',
      ...(callbackData ? { biz_opaque_callback_data: callbackData } : {}),
      text: { preview_url: false, body: text },
      ...(replyToWamid ? { context: { message_id: replyToWamid } } : {}),
    });
    return { wamid: json?.messages?.[0]?.id ?? null };
  };

  const sendReaction = async ({ to, wamid, emoji }) => {
    const json = await post('sendReaction', {
      recipient_type: 'individual',
      to,
      type: 'reaction',
      reaction: { message_id: wamid, emoji },
    });
    return { wamid: json?.messages?.[0]?.id ?? null };
  };

  const sendLocation = async ({ to, latitude, longitude, name, address, replyToWamid }) => {
    const json = await post('sendLocation', {
      recipient_type: 'individual',
      to,
      type: 'location',
      location: { latitude, longitude, ...(name ? { name } : {}), ...(address ? { address } : {}) },
      ...(replyToWamid ? { context: { message_id: replyToWamid } } : {}),
    });
    return { wamid: json?.messages?.[0]?.id ?? null };
  };

  const uploadMedia = async ({ buffer, mimeType, filename }) => {
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('type', mimeType);
    form.append('file', new Blob([buffer], { type: mimeType }), filename || 'upload');

    const res = await fetch(`${GRAPH_URL}/${phoneNumberId}/media`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    });
    const json = await parseBody(res);
    if (!res.ok) {
      const detail = json?.error?.message ?? `HTTP ${res.status}`;
      logger?.warn('[whatsapp] media upload failed', { status: res.status, detail });
      const error = new Error(detail);
      error.httpStatus = res.status;
      error.code = json?.error?.code;
      error.subcode = json?.error?.error_subcode;
      throw error;
    }
    return json?.id ?? null;
  };

  const mediaKindFor = (mimeType = '') => {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    return 'document';
  };

  const sendMedia = async ({ to, mediaId, mimeType, filename, caption, voice = false, replyToWamid }) => {
    const kind = mediaKindFor(mimeType);
    const payload = { id: mediaId };
    if (voice && kind === 'audio') payload.voice = true;
    if (caption && kind !== 'audio') payload.caption = caption;
    if (kind === 'document' && filename) payload.filename = filename;

    const json = await post('sendMedia', {
      recipient_type: 'individual',
      to,
      type: kind,
      [kind]: payload,
      ...(replyToWamid ? { context: { message_id: replyToWamid } } : {}),
    });
    return { wamid: json?.messages?.[0]?.id ?? null, kind };
  };

  const getMediaUrl = async (mediaId) => {
    const res = await fetch(`${GRAPH_URL}/${mediaId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const json = await parseBody(res);
    if (!res.ok) return null;
    return json?.url ?? null;
  };

  const downloadMedia = async (url) => {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  };

  const markRead = async ({ wamid }) => {
    try {
      await post('markRead', { status: 'read', message_id: wamid });
      return true;
    } catch {
      return false;
    }
  };

  return { isConfigured, listTemplates, createTemplate, sendTemplate, sendText, sendReaction, sendLocation, uploadMedia, sendMedia, getMediaUrl, downloadMedia, markRead };
}
