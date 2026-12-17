import { createHmac, timingSafeEqual } from 'node:crypto';
import { mediaTypes } from './media.js';

function signed(rawBody, header, secret) {
  if (!Buffer.isBuffer(rawBody) || !/^sha256=[a-f\d]{64}$/i.test(header ?? '')) return false;
  return timingSafeEqual(createHmac('sha256', secret).update(rawBody).digest(), Buffer.from(header.slice(7), 'hex'));
}

const events = (value) => Array.isArray(value) ? value : [];
const nonempty = (value, limit) => typeof value === 'string' && value.length > 0 && value.length <= limit;
const dateOf = (value) => {
  if (!/^\d{1,12}$/.test(String(value))) return null;
  const date = new Date(Number(value) * 1000);
  return +date <= Date.now() + 60_000 ? date : null;
};

export function createInboxWebhook({ config, service, logger }) {
  const verify = (req, res) => {
    const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
    if (mode !== 'subscribe' || token !== config.verifyToken || !/^\d{1,64}$/.test(challenge ?? '') ||
        typeof challenge !== 'string') return res.sendStatus(403);
    res.type('text/plain').send(challenge);
  };

  const receive = async (req, res) => {
    if (!signed(req.body, req.get('x-hub-signature-256'), config.appSecret)) return res.sendStatus(403);
    let payload;
    try {
      payload = JSON.parse(req.body.toString('utf8'));
    } catch {
      return res.sendStatus(400);
    }
    if (payload?.object !== 'whatsapp_business_account') return res.sendStatus(200);
    try {
      for (const entry of events(payload.entry)) {
        if (entry?.id !== config.wabaId) continue;
        for (const change of events(entry.changes)) {
          const value = change?.value;
          if (change?.field !== 'messages' || value?.metadata?.phone_number_id !== config.phoneNumberId ||
              value?.messaging_product !== 'whatsapp') continue;
          for (const message of events(value.messages)) {
            const sentAt = dateOf(message?.timestamp);
            if (!nonempty(message?.id, 512) || !nonempty(message?.from, 256) || !sentAt) continue;
            const contact = events(value.contacts).find((item) => item?.wa_id === message.from);
            const phone = /^\d{6,15}$/.test(message.from) ? message.from : null;
            const name = typeof contact?.profile?.name === 'string' ? contact.profile.name.trim().slice(0, 120) : null;
            const type = nonempty(message.type, 40) ? message.type : 'unsupported';
            if (type === 'reaction') {
              const target = message.reaction?.message_id;
              const emoji = message.reaction?.emoji;
              if (nonempty(target, 512) && (emoji === undefined || typeof emoji === 'string')) {
                await service.recordReaction({ waId: message.from, wamid: target, emoji: emoji ?? '' });
              }
              continue;
            }
            const attached = mediaTypes.includes(type) ? message[type] : null;
            const media = nonempty(attached?.id, 512) ? {
              mediaId: attached.id,
              mimeType: nonempty(attached.mime_type, 200) ? attached.mime_type : null,
              filename: nonempty(attached.filename, 200) ? attached.filename : null,
            } : null;
            const place = type === 'location' ? message.location : null;
            const location = Number.isFinite(place?.latitude) && Number.isFinite(place?.longitude) ? {
              latitude: place.latitude, longitude: place.longitude,
              ...(nonempty(place.name, 300) && { name: place.name }), ...(nonempty(place.address, 500) && { address: place.address }),
            } : null;
            const caption = typeof attached?.caption === 'string' ? attached.caption.slice(0, 1024) : null;
            const tapped = type === 'button' ? message.button?.text
              : type === 'interactive' ? message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title : null;
            const text = type === 'text' && typeof message.text?.body === 'string' ? message.text.body.slice(0, 4096)
              : typeof tapped === 'string' ? tapped.slice(0, 256) : caption;
            const contextWamid = nonempty(message.context?.id, 512) ? message.context.id : null;
            await service.recordInbound({
              waId: message.from, phone, name, wamid: message.id, type, text, sentAt, contextWamid, media, location,
            });
            if (media) service.storeInboundMediaLater(message.id);
          }
          for (const status of events(value.statuses)) {
            const statusAt = dateOf(status?.timestamp);
            if (!nonempty(status?.id, 512) || !statusAt || typeof status.status !== 'string') continue;
            const code = status.errors?.[0]?.code;
            await service.recordStatus({
              wamid: status.id, status: status.status, statusAt,
              callbackId: status.biz_opaque_callback_data,
              errorCode: Number.isSafeInteger(code) ? String(code) : null,
            });
          }
        }
      }
      return res.sendStatus(200);
    } catch {
      logger.error('[staff-inbox] WhatsApp event could not be persisted');
      return res.sendStatus(503);
    }
  };
  return { verify, receive };
}
