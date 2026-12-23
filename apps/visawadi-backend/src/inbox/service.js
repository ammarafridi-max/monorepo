import mongoose from 'mongoose';
import { AppError } from '@travel-suite/utils';
import { tagOut } from './tags.js';
import { fileLimit, imageLimit, imageTypes, previewLabel, sendableTypes, storageShape, storedLimit } from './media.js';
import { checkValues, render } from './templates.js';
import { createVoiceEncoder, voiceInputTypes, voiceLimit, voiceMaxSeconds } from './voice.js';

const windowMs = 86_400_000;
const sendingTimeoutMs = 60_000;
const ranks = { sent: 2, failed: 3, delivered: 4, read: 5 };
const newestFirst = { sentAt: -1, _id: -1 };
const conversationOrder = { lastMessageAt: -1, _id: -1 };

export const validId = (id) => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);
const objectId = (value) => new mongoose.Types.ObjectId(value);
const escapeRegex = (text) => text.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');

export function pagination(value, field) {
  if (!value) return {};
  const [time, id, extra] = typeof value === 'string' ? value.split('.') : [];
  const at = new Date(Number(time));
  if (!/^\d+$/.test(time ?? '') || !Number.isFinite(+at) || !validId(id) || extra !== undefined) {
    throw new AppError('Invalid page cursor.', 400);
  }
  return { $or: [{ [field]: { $lt: at } }, { [field]: at, _id: { $lt: objectId(id) } }] };
}

export function page(items, limit, field) {
  const rows = items.slice(0, limit);
  const last = rows.at(-1);
  return { items: rows, nextCursor: items.length > limit ? `${+last[field]}.${last._id}` : null };
}

const mutedFor = (conversation, viewerId) => Boolean(viewerId) && (conversation.mutedBy ?? []).some((id) => String(id) === String(viewerId));

function threadInfo(conversation, contact, tagsById = new Map(), viewerId = null) {
  const { _id, lastInboundAt, lastMessageAt, preview, inboundCount, readThrough } = conversation;
  return {
    id: _id, name: contact?.savedName || contact?.name || null, phone: contact?.phone || null, lastMessageAt, preview,
    profileName: contact?.name || null, savedName: contact?.savedName || null,
    tags: (contact?.tagIds ?? []).map((tagId) => tagsById.get(String(tagId))).filter(Boolean),
    unreadCount: inboundCount - readThrough, muted: mutedFor(conversation, viewerId),
    windowExpiresAt: lastInboundAt ? new Date(+lastInboundAt + windowMs) : null,
  };
}

const emojiPattern = /^(?=.*\p{Extended_Pictographic})[\p{Extended_Pictographic}\p{Emoji_Component}\u200d\ufe0f]{1,16}$/u;

const quoteOf = (message) => message && { id: message._id, direction: message.direction, type: message.type, text: message.text };

function messageInfo(message, quoted = null) {
  const { _id, direction, type, text, sentAt, status, inboundSequence, clientRequestId, wamid } = message;
  const expiredAttempt = status === 'sending' && Date.now() - +sentAt > sendingTimeoutMs;
  return {
    id: _id, direction, type, text, sentAt, status: expiredAttempt ? 'unknown' : status, inboundSequence, clientRequestId,
    reactable: Boolean(wamid), replyTo: quoteOf(quoted),
    media: message.media?.mimeType || message.media?.mediaId
      ? {
        mimeType: message.media.mimeType ?? null, filename: message.media.filename ?? null, bytes: message.media.bytes ?? null,
        seconds: message.media.seconds ?? null,
      }
      : null,
    location: Number.isFinite(message.location?.latitude) ? {
      latitude: message.location.latitude, longitude: message.location.longitude,
      name: message.location.name ?? null, address: message.location.address ?? null,
    } : null,
    staffReaction: message.staffReaction || null, customerReaction: message.customerReaction || null,
    template: message.template?.name ? {
      name: message.template.name, displayName: message.template.displayName ?? message.template.name,
      footer: message.template.footer ?? null, buttons: message.template.buttons ?? [],
    } : null,
  };
}

export function createInboxService({ models, scope, whatsapp, storage, logger, alerts, toVoiceNote = createVoiceEncoder() }) {
  const { Contact, Conversation, Message, Status, Place, Tag, Template } = models;

  async function tagsFor(contacts) {
    const ids = [...new Set(contacts.flatMap((contact) => (contact?.tagIds ?? []).map(String)))];
    if (!ids.length) return new Map();
    const tags = await Tag.find({ ...scope, _id: { $in: ids } }).lean();
    return new Map(tags.map((tag) => [String(tag._id), tagOut(tag)]));
  }

  async function updatePreview(conversationId, messageId, sentAt, preview, session) {
    await Conversation.updateOne({
      ...scope, _id: conversationId, $or: [{ lastMessageAt: null }, { lastMessageAt: { $lte: sentAt } }],
    }, { $set: { lastMessageAt: sentAt, preview, previewMessageId: messageId } }, { session });
  }

  async function recordInbound({ waId, phone, name, wamid, type, text, sentAt, contextWamid = null, media = null, location = null }) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await Message.db.transaction(async (session) => {
          if (await Message.exists({ ...scope, wamid }).session(session)) return;
          const contact = await Contact.findOneAndUpdate({ ...scope, waId }, {
            $setOnInsert: { ...scope, waId },
            $set: { ...(phone && { phone }), ...(name && { name, searchName: name.toLowerCase() }) },
          }, { upsert: true, returnDocument: 'after', session });
          const conversation = await Conversation.findOneAndUpdate({ ...scope, contactId: contact._id }, {
            $setOnInsert: { ...scope, contactId: contact._id },
            $inc: { inboundCount: 1 },
            $max: { lastInboundAt: sentAt },
          }, { upsert: true, returnDocument: 'after', session });
          const [message] = await Message.create([{
            ...scope, conversationId: conversation._id, wamid, direction: 'inbound',
            type, text, sentAt, status: 'received', inboundSequence: conversation.inboundCount,
            ...(contextWamid && { contextWamid }), ...(media && { media }), ...(location && { location }),
          }], { session });
          await updatePreview(conversation._id, message._id, sentAt, previewLabel({ type, text, location, media }), session);
          await alerts?.enqueue({
            key: `wa-message:${message._id}`,
            body: `New message from ${contact.savedName || contact.name || (contact.phone ? `+${contact.phone}` : 'a customer')}`,
            data: { type: 'conversation', id: String(conversation._id), conversationId: String(conversation._id) },
            skipUserIds: conversation.mutedBy ?? [],
          }, { session });
        }, { writeConcern: { w: 'majority' } });
      } catch (err) {
        if (err.code !== 11000 || attempt === 2) throw err;
      }
    }
  }

  async function getConversation(id) {
    const conversation = validId(id) && await Conversation.findOne({ ...scope, _id: id }).lean();
    if (!conversation) throw new AppError('Conversation not found.', 404);
    return conversation;
  }

  async function list({ search, cursor, unread = false, tag, viewerId = null }) {
    if (search !== undefined && (typeof search !== 'string' || search.length > 100)) {
      throw new AppError('Invalid search.', 400);
    }
    if (typeof unread !== 'boolean') throw new AppError('Invalid unread filter.', 400);
    if (tag !== undefined && tag !== null && tag !== '' && !validId(tag)) throw new AppError('Invalid tag filter.', 400);
    const term = search?.trim().toLowerCase();
    const filters = term ? [
      { 'contact.searchName': new RegExp(escapeRegex(term)) },
      { 'contact.savedSearchName': new RegExp(escapeRegex(term)) },
    ] : [];
    if (term && /^[+0-9 ()-]+$/.test(term) && /\d/.test(term)) {
      filters.push({ 'contact.phone': new RegExp(term.replace(/\D/g, '')) });
    }
    const pipeline = [
      { $match: {
        ...scope, ...pagination(cursor, 'lastMessageAt'),
        ...(unread && { $expr: { $gt: ['$inboundCount', '$readThrough'] } }),
      } },
      { $sort: conversationOrder },
      { $lookup: {
        from: Contact.collection.name,
        localField: 'contactId', foreignField: '_id', pipeline: [{ $match: scope }], as: 'contact',
      } },
      { $unwind: '$contact' },
      ...(tag ? [{ $match: { 'contact.tagIds': objectId(tag) } }] : []),
      ...(filters.length ? [{ $match: { $or: filters } }] : []),
      { $limit: 31 },
      { $lookup: {
        from: Message.collection.name,
        localField: '_id', foreignField: 'conversationId',
        let: { previewId: '$previewMessageId', previewAt: '$lastMessageAt' },
        pipeline: [
          { $match: { ...scope, $expr: { $eq: ['$sentAt', '$$previewAt'] } } },
          { $match: { $expr: { $or: [
            { $eq: ['$_id', '$$previewId'] },
            { $eq: [{ $ifNull: ['$$previewId', null] }, null] },
          ] } } },
          { $project: { direction: 1, status: 1, text: 1 } },
          { $limit: 2 },
        ],
        as: 'previewMessages',
      } },
    ];
    const [conversations, totals] = await Promise.all([
      Conversation.aggregate(pipeline),
      Conversation.aggregate([
        { $match: scope },
        { $group: { _id: null, count: { $sum: { $subtract: ['$inboundCount', '$readThrough'] } } } },
      ]),
    ]);
    const result = page(conversations, 30, 'lastMessageAt');
    const tagsById = await tagsFor(result.items.map((row) => row.contact));
    const items = result.items.map((row) => {
      const [message] = row.previewMessages;
      const previewRead = row.previewMessages.length === 1 && message.direction === 'outbound' &&
        message.status === 'read' && (row.previewMessageId || message.text?.slice(0, 140) === row.preview);
      return { ...threadInfo(row, row.contact, tagsById, viewerId), previewRead: Boolean(previewRead) };
    });
    return { ...result, items, unreadCount: totals[0]?.count ?? 0 };
  }

  async function thread(id, cursor, viewerId = null) {
    const conversation = await getConversation(id);
    const [contact, messages] = await Promise.all([
      Contact.findOne({ ...scope, _id: conversation.contactId }).lean(),
      Message.find({ ...scope, conversationId: id, ...pagination(cursor, 'sentAt') })
        .sort(newestFirst).limit(41).lean(),
    ]);
    const result = page(messages, 40, 'sentAt');
    const contexts = [...new Set(result.items.map((message) => message.contextWamid).filter(Boolean))];
    const quoted = contexts.length
      ? await Message.find({ ...scope, conversationId: id, wamid: { $in: contexts } })
        .select('direction type text wamid').lean()
      : [];
    const byWamid = new Map(quoted.map((message) => [message.wamid, message]));
    return {
      ...result, conversation: threadInfo(conversation, contact, await tagsFor([contact]), viewerId),
      items: result.items.map((message) => messageInfo(message, byWamid.get(message.contextWamid))),
    };
  }

  async function renameContact({ id, name, userId }) {
    if (name !== null && typeof name !== 'string') throw new AppError('Enter a name.', 400);
    const savedName = name?.trim() || null;
    if (savedName && savedName.length > 80) throw new AppError('Names can be up to 80 characters.', 400);
    const conversation = await getConversation(id);
    const contact = await Contact.findOneAndUpdate(
      { ...scope, _id: conversation.contactId },
      savedName
        ? { $set: { savedName, savedSearchName: savedName.toLowerCase(), savedBy: userId } }
        : { $unset: { savedName: '', savedSearchName: '', savedBy: '' } },
      { returnDocument: 'after' },
    ).lean();
    if (!contact) throw new AppError('Contact not found.', 404);
    return threadInfo(conversation, contact, await tagsFor([contact]), userId);
  }

  async function setTags({ id, tagIds, userId = null }) {
    if (!Array.isArray(tagIds) || tagIds.length > 10 || !tagIds.every(validId)) {
      throw new AppError('Choose up to 10 tags.', 400);
    }
    const unique = [...new Set(tagIds.map(String))];
    const conversation = await getConversation(id);
    const found = await Tag.countDocuments({ ...scope, _id: { $in: unique } });
    if (found !== unique.length) throw new AppError('One of those tags no longer exists.', 409);
    const contact = await Contact.findOneAndUpdate(
      { ...scope, _id: conversation.contactId },
      { $set: { tagIds: unique.map(objectId) } },
      { returnDocument: 'after' },
    ).lean();
    if (!contact) throw new AppError('Contact not found.', 404);
    return threadInfo(conversation, contact, await tagsFor([contact]), userId);
  }

  function muteUpdate(muted, userId) {
    return muted ? { $addToSet: { mutedBy: objectId(userId) } } : { $pull: { mutedBy: objectId(userId) } };
  }

  async function setMuted({ id, muted, userId }) {
    if (typeof muted !== 'boolean') throw new AppError('Choose mute or unmute.', 400);
    if (!validId(id)) throw new AppError('Conversation not found.', 404);
    const conversation = await Conversation.findOneAndUpdate({ ...scope, _id: id }, muteUpdate(muted, userId), { returnDocument: 'after' }).lean();
    if (!conversation) throw new AppError('Conversation not found.', 404);
    const contact = await Contact.findOne({ ...scope, _id: conversation.contactId }).lean();
    return threadInfo(conversation, contact, await tagsFor([contact]), userId);
  }

  const tagList = (value) => value === undefined ? [] : value;

  async function bulkUpdate({ ids, mute, addTagIds, removeTagIds, userId }) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(validId)) {
      throw new AppError('Choose between 1 and 100 chats.', 400);
    }
    if (mute !== undefined && typeof mute !== 'boolean') throw new AppError('Choose mute or unmute.', 400);
    const add = tagList(addTagIds);
    const remove = tagList(removeTagIds);
    if (!Array.isArray(add) || !Array.isArray(remove) || add.length > 10 || remove.length > 50 ||
      ![...add, ...remove].every(validId)) {
      throw new AppError('Choose up to 10 tags to add.', 400);
    }
    const adding = [...new Set(add.map(String))];
    const removing = [...new Set(remove.map(String))].filter((tagId) => !adding.includes(tagId));
    if (mute === undefined && !adding.length && !removing.length) throw new AppError('Choose something to change.', 400);
    if (adding.length && await Tag.countDocuments({ ...scope, _id: { $in: adding } }) !== adding.length) {
      throw new AppError('One of those tags no longer exists.', 409);
    }
    const conversations = await Conversation.find({ ...scope, _id: { $in: [...new Set(ids)] } }).select('contactId').lean();
    if (!conversations.length) throw new AppError('Those chats no longer exist.', 404);
    if (mute !== undefined) {
      await Conversation.updateMany({ ...scope, _id: { $in: conversations.map(({ _id }) => _id) } }, muteUpdate(mute, userId));
    }
    let skipped = 0;
    if (adding.length || removing.length) {
      const contacts = { ...scope, _id: { $in: conversations.map(({ contactId }) => contactId) } };
      const next = { $setDifference: [{ $setUnion: [{ $ifNull: ['$tagIds', []] }, adding.map(objectId)] }, removing.map(objectId)] };
      const fits = { $lte: [{ $size: next }, 10] };
      skipped = await Contact.countDocuments({ ...contacts, $expr: { $not: [fits] } });
      await Contact.updateMany({ ...contacts, $expr: fits }, [{ $set: { tagIds: next } }], { updatePipeline: true });
    }
    return { updated: conversations.length, skipped };
  }

  async function targetMessage(conversation, messageId) {
    const target = validId(messageId) && await Message.findOne({ ...scope, _id: messageId, conversationId: conversation._id }).lean();
    if (!target) throw new AppError('Message not found.', 404);
    if (!target.wamid) throw new AppError('That message has not reached WhatsApp yet.', 409);
    return target;
  }

  function requireOpenWindow(conversation) {
    if (!conversation.lastInboundAt || Date.now() >= +conversation.lastInboundAt + windowMs) {
      throw new AppError('The 24-hour WhatsApp reply window has closed.', 409);
    }
  }

  async function react({ id, messageId, emoji }) {
    if (typeof emoji !== 'string' || (emoji !== '' && !emojiPattern.test(emoji))) throw new AppError('Choose an emoji.', 400);
    const conversation = await getConversation(id);
    requireOpenWindow(conversation);
    const target = await targetMessage(conversation, messageId);
    const contact = await Contact.findOne({ ...scope, _id: conversation.contactId }).lean();
    if (!contact) throw new AppError('Contact not found.', 404);
    try {
      await whatsapp.sendReaction({ to: contact.waId, wamid: target.wamid, emoji });
    } catch {
      throw new AppError('WhatsApp did not accept the reaction. Try again.', 502);
    }
    const updated = await Message.findOneAndUpdate(
      { ...scope, _id: target._id },
      emoji ? { $set: { staffReaction: emoji } } : { $unset: { staffReaction: '' } },
      { returnDocument: 'after' },
    ).lean();
    return messageInfo(updated);
  }

  async function recordReaction({ waId, wamid, emoji }) {
    const contact = await Contact.findOne({ ...scope, waId }).select('_id').lean();
    if (!contact) return;
    const conversation = await Conversation.findOne({ ...scope, contactId: contact._id }).select('_id').lean();
    if (!conversation) return;
    await Message.updateOne(
      { ...scope, wamid, conversationId: conversation._id },
      emoji ? { $set: { customerReaction: emoji } } : { $unset: { customerReaction: '' } },
    );
  }

  async function markRead(id, through) {
    if (!Number.isSafeInteger(through) || through < 0) throw new AppError('Invalid read marker.', 400);
    const conversation = await getConversation(id);
    if (through > conversation.inboundCount) throw new AppError('Invalid read marker.', 400);
    await Conversation.updateOne({ ...scope, _id: id }, { $max: { readThrough: through } });
  }

  function applyStatus(selector, event) {
    const { wamid, status, statusRank, statusAt, errorCode } = event;
    return Message.findOneAndUpdate({
      ...scope, ...selector, direction: 'outbound',
      $and: [
        { $or: [{ wamid }, { wamid: { $exists: false } }] },
        { $or: [{ statusRank: { $lt: statusRank } }, { statusRank, statusAt: { $lt: statusAt } }] },
      ],
    }, { $set: { wamid, status, statusRank, statusAt, errorCode } }, { returnDocument: 'after' }).lean();
  }

  async function recordStatus({ wamid, status, statusAt, errorCode, callbackId }) {
    const statusRank = Object.hasOwn(ranks, status) && ranks[status];
    if (!statusRank) return;
    const event = { wamid, status, statusRank, statusAt, errorCode };
    await Status.updateOne({ ...scope, wamid }, {
      $setOnInsert: { ...scope, wamid, expiresAt: new Date(Date.now() + 7 * windowMs) },
    }, { upsert: true }).catch((err) => { if (err.code !== 11000) throw err; });
    await Status.updateOne({
      ...scope, wamid, $or: [
        { statusRank: { $exists: false } }, { statusRank: { $lt: statusRank } },
        { statusRank, statusAt: { $lt: statusAt } },
      ],
    }, { $set: event });
    const latest = await Status.findOne({ ...scope, wamid }).lean();
    let applied = await applyStatus({ wamid }, latest);
    if (!applied && validId(callbackId) && !await Message.exists({ ...scope, wamid })) {
      applied = await applyStatus({ _id: callbackId }, latest);
    }
    const outbound = applied ?? await Message.findOne({ ...scope, wamid, direction: 'outbound' }).lean();
    if (outbound && outbound.status !== 'failed') {
      await updatePreview(outbound.conversationId, outbound._id, outbound.sentAt, previewLabel(outbound));
    }
  }

  const requestIdPattern = /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

  async function prepareOutbound({ id, clientRequestId, replyTo, userId, matches, windowFree = false }) {
    if (typeof clientRequestId !== 'string' || !requestIdPattern.test(clientRequestId)) {
      throw new AppError('Invalid reply request ID.', 400);
    }
    if (replyTo !== null && !validId(replyTo)) throw new AppError('Message not found.', 404);
    const conversation = await getConversation(id);
    const key = { ...scope, clientRequestId };
    const checkExisting = (existing) => {
      if (String(existing.conversationId) !== String(conversation._id) || String(existing.sentBy) !== String(userId) ||
          (existing.replyToId ?? null) !== (replyTo ?? null) || !matches(existing)) {
        throw new AppError('This request ID is already in use.', 409);
      }
      return messageInfo(existing);
    };
    const existing = await Message.findOne(key).lean();
    if (existing) return { done: checkExisting(existing) };
    if (!windowFree) requireOpenWindow(conversation);
    const quoted = replyTo ? await targetMessage(conversation, replyTo) : null;
    const contact = await Contact.findOne({ ...scope, _id: conversation.contactId }).lean();
    if (!contact) throw new AppError('Contact not found.', 404);
    return { conversation, key, checkExisting, quoted, contact };
  }

  async function dispatch({ conversation, key, checkExisting, quoted, userId, fields, send }) {
    const sentAt = new Date();
    let message;
    try {
      message = await Message.create({
        ...key, conversationId: conversation._id, direction: 'outbound', sentBy: userId, sentAt,
        status: 'sending', statusRank: 0, ...fields,
        ...(quoted && { contextWamid: quoted.wamid, replyToId: String(quoted._id) }),
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
      return checkExisting(await Message.findOne(key).lean());
    }
    const selector = { ...scope, _id: message._id };
    let wamid;
    let outcome = 'unknown';
    try {
      ({ wamid } = await send({ callbackData: String(message._id), replyToWamid: quoted?.wamid }));
      if (wamid) outcome = 'accepted';
    } catch (err) {
      if ([400, 401, 403, 404, 413, 415, 429].includes(err.httpStatus)) outcome = 'failed';
    }

    if (wamid) await Message.updateOne({ ...selector, wamid: { $exists: false } }, { $set: { wamid } });
    await Message.updateOne({ ...selector, statusRank: 0 }, {
      $set: { status: outcome, statusRank: outcome === 'accepted' ? 1 : 0 },
    });
    if (wamid) {
      const early = await Status.findOne({ ...scope, wamid }).lean();
      if (early?.statusRank) await applyStatus({ _id: message._id }, early);
    }
    const finalMessage = await Message.findOne(selector).lean();
    if (!['failed', 'unknown'].includes(finalMessage.status)) {
      await updatePreview(conversation._id, finalMessage._id, sentAt, previewLabel(finalMessage));
    }
    return messageInfo(finalMessage, quoted);
  }

  async function reply({ id, text, clientRequestId, userId, replyTo = null }) {
    if (typeof text !== 'string' || !text.trim() || text.length > 4096) {
      throw new AppError('Enter a reply of 1 to 4096 characters.', 400);
    }
    text = text.trim();
    const prepared = await prepareOutbound({
      id, clientRequestId, replyTo, userId, matches: (existing) => existing.type === 'text' && existing.text === text,
    });
    if (prepared.done) return prepared.done;
    return dispatch({
      ...prepared, userId, fields: { type: 'text', text },
      send: (extra) => whatsapp.sendText({ to: prepared.contact.waId, text, ...extra }),
    });
  }

  async function sendTemplate({ id, templateId, values, clientRequestId, userId }) {
    const template = validId(templateId) && await Template.findOne({ ...scope, _id: templateId }).lean();
    if (!template) throw new AppError('Template not found.', 404);
    if (template.status !== 'APPROVED' || template.sendable === false) {
      throw new AppError('Only approved templates can be sent.', 409);
    }
    const parameters = checkValues(values, template.variables?.length ?? 0);
    const text = render(template.body, parameters);
    const prepared = await prepareOutbound({
      id, clientRequestId, replyTo: null, userId, windowFree: true,
      matches: (existing) => existing.type === 'template' && String(existing.template?.templateId) === String(template._id) && existing.text === text,
    });
    if (prepared.done) return prepared.done;
    return dispatch({
      ...prepared, userId,
      fields: {
        type: 'template', text,
        template: {
          templateId: template._id, name: template.name, language: template.language,
          displayName: template.displayName || template.name, footer: template.footer ?? null, buttons: template.buttons ?? [],
        },
      },
      send: ({ callbackData }) => whatsapp.sendTemplate({
        to: prepared.contact.waId, name: template.name, language: template.language, parameters, callbackData,
      }),
    });
  }

  async function sendAttachment({ id, file, caption, clientRequestId, userId, replyTo = null }) {
    if (!file?.buffer?.length) throw new AppError('Choose a file to send.', 400);
    const mimeType = String(file.mimetype ?? '').toLowerCase();
    if (!sendableTypes.includes(mimeType)) throw new AppError('Send a JPEG or PNG photo, or a PDF, Word, Excel or text file.', 415);
    const isImage = imageTypes.includes(mimeType);
    if (file.buffer.length > (isImage ? imageLimit : fileLimit)) {
      throw new AppError(isImage ? 'Photos can be up to 5 MB.' : 'Files can be up to 16 MB.', 413);
    }
    if (caption !== undefined && caption !== null && (typeof caption !== 'string' || caption.length > 1024)) {
      throw new AppError('Captions can be up to 1024 characters.', 400);
    }
    const text = caption?.trim() || null;
    const filename = typeof file.originalname === 'string' ? file.originalname.slice(0, 200) : null;
    const type = isImage ? 'image' : 'document';
    const prepared = await prepareOutbound({
      id, clientRequestId, replyTo, userId,
      matches: (existing) => existing.type === type && (existing.text ?? null) === text,
    });
    if (prepared.done) return prepared.done;
    const shape = storageShape(mimeType);
    let saved;
    try {
      saved = await storage.saveAuthenticatedFile(file.buffer, `${prepared.conversation._id}/${clientRequestId}${shape.suffix}`, {
        resourceType: shape.resourceType,
      });
    } catch {
      throw new AppError('The file could not be stored. Try again.', 502);
    }
    const media = {
      mimeType, filename, bytes: file.buffer.length,
      publicId: saved.publicId, resourceType: shape.resourceType, format: shape.format,
    };
    return dispatch({
      ...prepared, userId, fields: { type, text, media },
      send: async (extra) => {
        const mediaId = await whatsapp.uploadMedia({ buffer: file.buffer, mimeType, filename });
        if (!mediaId) return { wamid: null };
        await Message.updateOne({ ...prepared.key }, { $set: { 'media.mediaId': mediaId } });
        return whatsapp.sendMedia({
          to: prepared.contact.waId, mediaId, mimeType, filename, caption: text ?? undefined, replyToWamid: extra.replyToWamid,
        });
      },
    });
  }

  async function sendVoiceNote({ id, file, seconds, clientRequestId, userId, replyTo = null }) {
    if (!file?.buffer?.length) throw new AppError('Record a voice message to send.', 400);
    const mimeType = String(file.mimetype ?? '').split(';')[0].trim().toLowerCase();
    if (!voiceInputTypes.includes(mimeType)) throw new AppError('Voice messages must be audio recordings.', 415);
    if (file.buffer.length > voiceLimit) throw new AppError('Voice messages can be up to 16 MB.', 413);
    const length = Number(seconds);
    const duration = Number.isFinite(length) && length > 0 ? Math.min(Math.round(length), voiceMaxSeconds) : null;
    const prepared = await prepareOutbound({
      id, clientRequestId, replyTo, userId, matches: (existing) => existing.type === 'audio',
    });
    if (prepared.done) return prepared.done;
    let voice;
    try {
      voice = await toVoiceNote(file.buffer);
    } catch {
      throw new AppError('The recording could not be converted. Try recording again.', 422);
    }
    if (!voice?.length || voice.length > voiceLimit) throw new AppError('The recording could not be converted. Try recording again.', 422);
    const shape = storageShape('audio/ogg');
    let saved;
    try {
      saved = await storage.saveAuthenticatedFile(voice, `${prepared.conversation._id}/${clientRequestId}${shape.suffix}`, {
        resourceType: shape.resourceType,
      });
    } catch {
      throw new AppError('The recording could not be stored. Try again.', 502);
    }
    const media = {
      mimeType: 'audio/ogg', filename: null, bytes: voice.length, seconds: duration,
      publicId: saved.publicId, resourceType: shape.resourceType, format: shape.format,
    };
    return dispatch({
      ...prepared, userId, fields: { type: 'audio', text: null, media },
      send: async (extra) => {
        const mediaId = await whatsapp.uploadMedia({ buffer: voice, mimeType: 'audio/ogg', filename: 'voice.ogg' });
        if (!mediaId) return { wamid: null };
        await Message.updateOne({ ...prepared.key }, { $set: { 'media.mediaId': mediaId } });
        return whatsapp.sendMedia({
          to: prepared.contact.waId, mediaId, mimeType: 'audio/ogg', voice: true, replyToWamid: extra.replyToWamid,
        });
      },
    });
  }

  async function sendPlace({ id, placeId, clientRequestId, userId, replyTo = null }) {
    const place = validId(placeId) && await Place.findOne({ ...scope, _id: placeId }).lean();
    if (!place) throw new AppError('Place not found.', 404);
    const location = { latitude: place.latitude, longitude: place.longitude, name: place.name, address: place.address || undefined };
    const prepared = await prepareOutbound({
      id, clientRequestId, replyTo, userId,
      matches: (existing) => existing.type === 'location' && existing.location?.name === place.name,
    });
    if (prepared.done) return prepared.done;
    return dispatch({
      ...prepared, userId, fields: { type: 'location', location },
      send: (extra) => whatsapp.sendLocation({ to: prepared.contact.waId, ...location, replyToWamid: extra.replyToWamid }),
    });
  }

  async function storeInboundMedia(selector) {
    const message = await Message.findOne({ ...scope, ...selector, direction: 'inbound', 'media.mediaId': { $type: 'string' } }).lean();
    if (!message || message.media.publicId) return message;
    const url = await whatsapp.getMediaUrl(message.media.mediaId);
    const buffer = url && await whatsapp.downloadMedia(url);
    if (!buffer?.length || buffer.length > storedLimit) {
      await Message.updateOne({ ...scope, _id: message._id }, { $set: { 'media.storeFailedAt': new Date() } });
      return message;
    }
    const shape = storageShape(message.media.mimeType);
    const saved = await storage.saveAuthenticatedFile(buffer, `${message.conversationId}/${message._id}${shape.suffix}`, {
      resourceType: shape.resourceType,
    });
    return Message.findOneAndUpdate({ ...scope, _id: message._id }, { $set: {
      'media.publicId': saved.publicId, 'media.resourceType': shape.resourceType, 'media.format': shape.format,
      'media.bytes': buffer.length,
    }, $unset: { 'media.storeFailedAt': '' } }, { returnDocument: 'after' }).lean();
  }

  function storeInboundMediaLater(wamid) {
    void storeInboundMedia({ wamid }).catch(() => logger?.warn('[staff-inbox] could not store WhatsApp media'));
  }

  async function mediaLink({ id, messageId }) {
    const conversation = await getConversation(id);
    let message = validId(messageId) && await Message.findOne({ ...scope, _id: messageId, conversationId: conversation._id }).lean();
    if (!message?.media) throw new AppError('Attachment not found.', 404);
    if (!message.media.publicId && message.direction === 'inbound') {
      message = await storeInboundMedia({ _id: message._id }).catch(() => message);
    }
    if (!message?.media?.publicId) throw new AppError('This attachment is no longer available from WhatsApp.', 410);
    const { publicId, resourceType, format, mimeType, filename } = message.media;
    return {
      url: storage.signSecureUrl(publicId, 300, { resourceType, format: format ?? undefined }),
      expiresInSeconds: 300, mimeType: mimeType ?? null, filename: filename ?? null,
    };
  }

  const pendingChats = () => Conversation.countDocuments({ ...scope, $expr: { $gt: ['$inboundCount', '$readThrough'] } });

  return {
    pendingChats, recordInbound, recordReaction, recordStatus, list, thread, markRead, reply, react, renameContact, setTags, setMuted, bulkUpdate,
    sendAttachment, sendVoiceNote, sendPlace, sendTemplate, mediaLink, storeInboundMediaLater,
  };
}
