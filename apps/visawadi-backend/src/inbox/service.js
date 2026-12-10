import mongoose from 'mongoose';
import { AppError } from '@travel-suite/utils';

const windowMs = 86_400_000;
const sendingTimeoutMs = 60_000;
const ranks = { sent: 2, failed: 3, delivered: 4, read: 5 };
const newestFirst = { sentAt: -1, _id: -1 };
const conversationOrder = { lastMessageAt: -1, _id: -1 };

export const validId = (id) => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);
const objectId = (value) => new mongoose.Types.ObjectId(value);
const escapeRegex = (text) => text.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');

function pagination(value, field) {
  if (!value) return {};
  const [time, id, extra] = typeof value === 'string' ? value.split('.') : [];
  const at = new Date(Number(time));
  if (!/^\d+$/.test(time ?? '') || !Number.isFinite(+at) || !validId(id) || extra !== undefined) {
    throw new AppError('Invalid page cursor.', 400);
  }
  return { $or: [{ [field]: { $lt: at } }, { [field]: at, _id: { $lt: objectId(id) } }] };
}

function page(items, limit, field) {
  const rows = items.slice(0, limit);
  const last = rows.at(-1);
  return { items: rows, nextCursor: items.length > limit ? `${+last[field]}.${last._id}` : null };
}

function threadInfo(conversation, contact) {
  const { _id, lastInboundAt, lastMessageAt, preview, inboundCount, readThrough } = conversation;
  return {
    id: _id, name: contact?.name || null, phone: contact?.phone || null, lastMessageAt, preview,
    unreadCount: inboundCount - readThrough,
    windowExpiresAt: lastInboundAt ? new Date(+lastInboundAt + windowMs) : null,
  };
}

function messageInfo(message) {
  const { _id, direction, type, text, sentAt, status, inboundSequence, clientRequestId } = message;
  const expiredAttempt = status === 'sending' && Date.now() - +sentAt > sendingTimeoutMs;
  return { id: _id, direction, type, text, sentAt, status: expiredAttempt ? 'unknown' : status, inboundSequence, clientRequestId };
}

export function createInboxService({ models, scope, whatsapp }) {
  const { Contact, Conversation, Message, Status, Session, PushJob } = models;

  async function updatePreview(conversationId, messageId, sentAt, preview, session) {
    await Conversation.updateOne({
      ...scope, _id: conversationId, $or: [{ lastMessageAt: null }, { lastMessageAt: { $lte: sentAt } }],
    }, { $set: { lastMessageAt: sentAt, preview, previewMessageId: messageId } }, { session });
  }

  async function recordInbound({ waId, phone, name, wamid, type, text, sentAt }) {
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
          }], { session });
          await updatePreview(conversation._id, message._id, sentAt, text?.slice(0, 140) || 'Attachment', session);
          const devices = await Session.find({ ...scope, pushToken: { $type: 'string' }, expiresAt: { $gt: new Date() } })
            .select('_id').session(session).lean();
          if (devices.length) {
            await PushJob.insertMany(devices.map(({ _id }) => ({
              ...scope, messageId: message._id, conversationId: conversation._id, sessionId: _id,
              nextAttempt: new Date(), expiresAt: new Date(Date.now() + 2 * windowMs), doneAt: null,
            })), { session });
          }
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

  async function list({ search, cursor, unread = false }) {
    if (search !== undefined && (typeof search !== 'string' || search.length > 100)) {
      throw new AppError('Invalid search.', 400);
    }
    if (typeof unread !== 'boolean') throw new AppError('Invalid unread filter.', 400);
    const term = search?.trim().toLowerCase();
    const filters = term ? [{ 'contact.searchName': new RegExp(escapeRegex(term)) }] : [];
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
    const items = result.items.map((row) => {
      const [message] = row.previewMessages;
      const previewRead = row.previewMessages.length === 1 && message.direction === 'outbound' &&
        message.status === 'read' && (row.previewMessageId || message.text?.slice(0, 140) === row.preview);
      return { ...threadInfo(row, row.contact), previewRead: Boolean(previewRead) };
    });
    return { ...result, items, unreadCount: totals[0]?.count ?? 0 };
  }

  async function thread(id, cursor) {
    const conversation = await getConversation(id);
    const [contact, messages] = await Promise.all([
      Contact.findOne({ ...scope, _id: conversation.contactId }).lean(),
      Message.find({ ...scope, conversationId: id, ...pagination(cursor, 'sentAt') })
        .sort(newestFirst).limit(41).lean(),
    ]);
    const result = page(messages, 40, 'sentAt');
    return { ...result, conversation: threadInfo(conversation, contact), items: result.items.map(messageInfo) };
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
      await updatePreview(outbound.conversationId, outbound._id, outbound.sentAt, outbound.text.slice(0, 140));
    }
  }

  async function reply({ id, text, clientRequestId, userId }) {
    if (typeof text !== 'string' || !text.trim() || text.length > 4096) {
      throw new AppError('Enter a reply of 1 to 4096 characters.', 400);
    }
    if (typeof clientRequestId !== 'string' || !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(clientRequestId)) {
      throw new AppError('Invalid reply request ID.', 400);
    }

    text = text.trim();
    const conversation = await getConversation(id);
    const key = { ...scope, clientRequestId };
    const checkExisting = (existing) => {
      if (String(existing.conversationId) !== String(conversation._id) || existing.text !== text ||
          String(existing.sentBy) !== String(userId)) {
        throw new AppError('This request ID is already in use.', 409);
      }
      return messageInfo(existing);
    };

    const existing = await Message.findOne(key).lean();
    if (existing) return checkExisting(existing);
    if (!conversation.lastInboundAt || Date.now() >= +conversation.lastInboundAt + windowMs) {
      throw new AppError('The 24-hour WhatsApp reply window has closed.', 409);
    }
    const contact = await Contact.findOne({ ...scope, _id: conversation.contactId }).lean();
    if (!contact) throw new AppError('Contact not found.', 404);
    const sentAt = new Date();
    let message;
    try {
      message = await Message.create({
        ...key, conversationId: conversation._id, direction: 'outbound',
        type: 'text', text, sentBy: userId, sentAt, status: 'sending', statusRank: 0,
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
      return checkExisting(await Message.findOne(key).lean());
    }
    const selector = { ...scope, _id: message._id };
    let wamid;
    let outcome = 'unknown';
    try {
      ({ wamid } = await whatsapp.sendText({ to: contact.waId, text, callbackData: String(message._id) }));
      if (wamid) outcome = 'accepted';
    } catch (err) {
      if ([400, 401, 403, 404, 429].includes(err.httpStatus)) outcome = 'failed';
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
      await updatePreview(conversation._id, finalMessage._id, sentAt, text.slice(0, 140));
    }
    return messageInfo(finalMessage);
  }

  return { recordInbound, recordStatus, list, thread, markRead, reply };
}
