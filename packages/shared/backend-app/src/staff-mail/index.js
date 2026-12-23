import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { AppError } from '@travel-suite/utils';
import { createGmailClient } from '@travel-suite/gmail';
import { createStaffMailModels } from './models.js';
import { createStaffMailSync } from './sync.js';
import { buildReply, replyRecipients, signOffFor } from './format.js';
import { page, pagination, validId } from '../paging.js';

const ticketTtlMs = 5 * 60_000;
const fileLimit = 16 * 1024 * 1024;
const inlineTypes = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf']);
const pageSize = 30;
const escapeRegex = (text) => text.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: fileLimit, files: 10, fields: 5 } });

function replyFiles(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  upload.array('file', 10)(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(new AppError('Attachments can be up to 16 MB in total.', 413));
    if (err.code === 'LIMIT_FILE_COUNT') return next(new AppError('Attach up to 10 files.', 413));
    return next(new AppError('The files could not be read.', 400));
  });
}

const sameLength = (a, b) => a.length === b.length && timingSafeEqual(a, b);

const threadSummary = (thread) => ({
  id: thread._id, subject: thread.subject, name: thread.customerName || null, email: thread.customerEmail,
  snippet: thread.snippet, lastMessageAt: thread.lastMessageAt, unread: Boolean(thread.unread),
  automated: Boolean(thread.automated), messageCount: thread.messageCount,
});

const messageOut = (message) => ({
  id: message._id, direction: message.direction, from: message.from, to: message.to ?? [], cc: message.cc ?? [],
  subject: message.subject, sentAt: message.sentAt, text: message.text ?? '', quoted: message.quoted ?? '',
  attachments: message.attachments ?? [], sentBy: message.sentBy ?? null, sendState: message.sendState ?? null,
});

const gmailFailure = (err) => new AppError(err.httpStatus === 404 ? 'This email no longer exists in Gmail.' : 'Gmail did not respond. Try again.',
  err.httpStatus === 404 ? 404 : 502);

export function createStaffMail({ db, config, gmail, alerts, logger, fromName, findContact = async () => null }) {
  if (!config?.enabled) return null;
  if (!fromName) throw new Error('Staff mail requires the brand name to send from.');
  const { mailbox, topicName, clientId, clientSecret, refreshToken, pushToken } = config;
  if (!/^[^@\s]+@[^@\s]+$/.test(mailbox ?? '') || !topicName || !clientId || !clientSecret || !refreshToken ||
      typeof pushToken !== 'string' || pushToken.length < 24) {
    throw new Error('Staff mail requires a mailbox, Pub/Sub topic, OAuth client, refresh token and a push token of 24+ characters.');
  }
  const client = gmail ?? createGmailClient({ clientId, clientSecret, refreshToken, mailbox, logger, timeoutMs: 20_000 });
  const models = createStaffMailModels(db);
  const { MailThread, MailMessage } = models;
  const scope = { mailbox };
  const sync = createStaffMailSync({ models, gmail: client, mailbox, topicName, alerts, logger });
  const ticketKey = createHash('sha256').update(`attachments:${pushToken}`).digest();
  const pushSecret = Buffer.from(pushToken);

  const sign = (payload) => createHmac('sha256', ticketKey).update(payload).digest('base64url');

  async function getThread(id) {
    const thread = validId(id) && await MailThread.findOne({ ...scope, _id: id }).lean();
    if (!thread) throw new AppError('Email not found.', 404);
    return thread;
  }

  async function list({ cursor, unread, q }) {
    if (q !== undefined && (typeof q !== 'string' || q.length > 100)) throw new AppError('Invalid search.', 400);
    await sync.syncIfStale().catch((err) => logger?.warn('[mail] list sync failed', { error: err.message }));
    const term = q?.trim().toLowerCase();
    const rows = await MailThread.find({
      ...scope, inInbox: true, ...pagination(cursor, 'lastMessageAt'),
      ...(unread && { unread: true }),
      ...(term && { searchText: new RegExp(escapeRegex(term)) }),
    }).sort({ lastMessageAt: -1, _id: -1 }).limit(pageSize + 1).lean();
    const result = page(rows, pageSize, 'lastMessageAt');
    return { items: result.items.map(threadSummary), nextCursor: result.nextCursor };
  }

  async function detail(id) {
    const thread = await getThread(id);
    const [messages, lead] = await Promise.all([
      MailMessage.find({ ...scope, threadId: thread._id, sendState: { $ne: 'failed' } }).sort({ sentAt: 1, _id: 1 }).lean(),
      thread.customerEmail ? findContact(thread.customerEmail) : null,
    ]);
    return {
      mailbox,
      thread: threadSummary(thread),
      messages: messages.filter(({ gmailMessageId, sendState }) => gmailMessageId || sendState === 'sent').map(messageOut),
      lead: lead ?? null,
    };
  }

  async function changeLabels(id, removeLabelIds) {
    const thread = await getThread(id);
    try {
      await client.modifyThread({ id: thread.gmailThreadId, removeLabelIds });
    } catch (err) {
      throw gmailFailure(err);
    }
    await sync.syncThread(thread.gmailThreadId);
  }

  async function reply({ id, text, clientRequestId, files = [], user }) {
    const body = typeof text === 'string' ? text.trim() : '';
    if (!body || body.length > 10_000) throw new AppError('Write a reply of up to 10,000 characters.', 400);
    if (typeof clientRequestId !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(clientRequestId)) {
      throw new AppError('Invalid request id.', 400);
    }
    if (files.reduce((total, file) => total + file.size, 0) > fileLimit) throw new AppError('Attachments can be up to 16 MB in total.', 413);
    const thread = await getThread(id);
    const last = await MailMessage.findOne({ ...scope, threadId: thread._id, gmailMessageId: { $type: 'string' } })
      .sort({ sentAt: -1, _id: -1 }).lean();
    if (!last) throw new AppError('Email not found.', 404);

    const rfcMessageId = `<staff-${clientRequestId}@${mailbox.split('@')[1]}>`;
    const claim = (id, from) => MailMessage.findOneAndUpdate({ _id: id, sendState: from }, { $set: { sendState: 'sending' } }, { returnDocument: 'after' }).lean();
    let reservation;
    let alreadySentId = null;
    try {
      reservation = await MailMessage.create({
        ...scope, threadId: thread._id, clientRequestId, sendState: 'sending', direction: 'outbound',
        sentBy: user.id, sentAt: new Date(), text: body,
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
      const existing = await MailMessage.findOne({ ...scope, clientRequestId }).lean();
      if (!existing || String(existing.threadId) !== String(thread._id)) throw new AppError('This reply is already being sent.', 409);
      if (existing.sendState === 'sent') return messageOut(existing);
      if (existing.sendState === 'sending') throw new AppError('This reply is already being sent.', 409);
      if (existing.sendState === 'unknown') {
        try {
          alreadySentId = await client.findByMessageId(rfcMessageId);
        } catch {
          throw new AppError('Gmail did not respond. Try again.', 502);
        }
      }
      reservation = alreadySentId ? existing : await claim(existing._id, existing.sendState);
      if (!reservation) throw new AppError('This reply is already being sent.', 409);
    }

    const { to, cc } = replyRecipients({ last, mailbox });
    const signOff = signOffFor(user.name, fromName);
    let sentId = alreadySentId;
    if (!sentId) {
      const raw = buildReply({
        mailbox, fromName, to, cc, subject: thread.subject || last.subject,
        inReplyTo: last.messageIdHeader, references: last.references, text: body, signOff, messageId: rfcMessageId,
        attachments: files.map((file) => ({ filename: file.originalname, mimeType: file.mimetype, buffer: file.buffer })),
      });
      try {
        sentId = (await client.send({ raw, threadId: thread.gmailThreadId })).id;
      } catch (err) {
        const definite = err.httpStatus >= 400 && err.httpStatus < 500;
        await MailMessage.updateOne({ _id: reservation._id }, { $set: { sendState: definite ? 'failed' : 'unknown' } });
        logger?.warn('[mail] reply failed', { status: err.httpStatus, error: err.message });
        throw new AppError('The email could not be sent. Try again.', 502);
      }
    }

    const sentFields = {
      gmailMessageId: sentId, gmailThreadId: thread.gmailThreadId, sendState: 'sent',
      from: { name: fromName, email: mailbox }, to, cc, subject: thread.subject, text: `${body}${signOff}`,
      attachments: files.map((file) => ({ filename: file.originalname, mimeType: file.mimetype, bytes: file.size })),
    };
    try {
      await MailMessage.updateOne({ _id: reservation._id }, { $set: sentFields });
    } catch (err) {
      if (err.code !== 11000) throw err;
      await MailMessage.deleteOne({ _id: reservation._id });
      await MailMessage.updateOne({ ...scope, gmailMessageId: sentId }, { $set: { clientRequestId, sentBy: user.id, sendState: 'sent' } });
    }
    await sync.syncThread(thread.gmailThreadId).catch((err) => logger?.warn('[mail] sync after reply failed', { error: err.message }));
    return messageOut(await MailMessage.findOne({ ...scope, clientRequestId }).lean());
  }

  async function attachmentPath({ id, messageId, attachmentId }) {
    const thread = await getThread(id);
    const message = validId(messageId) && await MailMessage.findOne({ ...scope, _id: messageId, threadId: thread._id }).lean();
    const file = message?.attachments?.find((item) => item.attachmentId === attachmentId);
    if (!file || !message.gmailMessageId) throw new AppError('Attachment not found.', 404);
    const payload = Buffer.from(JSON.stringify({
      m: message.gmailMessageId, a: attachmentId, n: file.filename, t: file.mimeType, exp: Date.now() + ticketTtlMs,
    })).toString('base64url');
    return { path: `/api/gmail/attachments/${payload}.${sign(payload)}` };
  }

  const router = Router();
  const send = (res, data) => res.json({ status: 'success', data });
  router.get('/mail/threads', async (req, res) => send(res, await list({
    cursor: req.query.cursor, unread: req.query.unread === '1', q: req.query.q,
  })));
  router.get('/mail/threads/:id', async (req, res) => send(res, await detail(req.params.id)));
  router.patch('/mail/threads/:id/read', async (req, res) => {
    await changeLabels(req.params.id, ['UNREAD']);
    res.sendStatus(204);
  });
  router.post('/mail/threads/:id/archive', async (req, res) => {
    await changeLabels(req.params.id, ['INBOX']);
    res.sendStatus(204);
  });
  router.post('/mail/threads/:id/replies', replyFiles, async (req, res) => send(res, await reply({
    id: req.params.id, text: req.body?.text, clientRequestId: req.body?.clientRequestId, files: req.files ?? [], user: req.inboxUser,
  })));
  router.get('/mail/threads/:id/messages/:messageId/attachments/:attachmentId', async (req, res) => send(res, await attachmentPath(req.params)));

  const push = (req, res) => {
    if (!sameLength(Buffer.from(String(req.params.token ?? '')), pushSecret)) return res.sendStatus(404);
    res.sendStatus(204);
    sync.syncHistory().catch((err) => logger?.error('[mail] push sync failed', { error: err.message }));
    return undefined;
  };

  const attachment = async (req, res) => {
    const [payload, signature, extra] = String(req.params.ticket ?? '').split('.');
    if (!payload || !signature || extra !== undefined || !sameLength(Buffer.from(signature), Buffer.from(sign(payload)))) {
      return res.sendStatus(404);
    }
    let ticket;
    try { ticket = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch { return res.sendStatus(404); }
    if (!(ticket?.exp > Date.now())) return res.sendStatus(404);
    try {
      const bytes = await client.getAttachment({ messageId: ticket.m, attachmentId: ticket.a });
      const viewable = inlineTypes.has(String(ticket.t).toLowerCase());
      res.set({
        'Content-Type': viewable ? ticket.t : 'application/octet-stream',
        'Content-Disposition': `${viewable ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(ticket.n || 'attachment')}`,
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.send(bytes);
    } catch (err) {
      logger?.warn('[mail] attachment fetch failed', { status: err.httpStatus });
      return res.sendStatus(err.httpStatus === 404 ? 404 : 502);
    }
  };

  async function prepare() {
    await Promise.all(Object.values(models).map(async (model) => {
      await model.createCollection();
      await model.createIndexes();
    }));
  }

  const pendingThreads = () => MailThread.countDocuments({ ...scope, inInbox: true, unread: true, automated: false });

  return { models, sync, router, push, attachment, prepare, pendingThreads, gmail: client };
}
