import { parseGmailMessage } from './format.js';

const leaseMs = 30_000;
const renewBeforeMs = 2 * 86_400_000;
const hiddenLabels = ['DRAFT', 'TRASH', 'SPAM'];

const snippetOf = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);

function threadFields(parsed, mailbox) {
  const ordered = [...parsed].sort((a, b) => a.sentAt - b.sentAt);
  const last = ordered.at(-1);
  const lastInbound = ordered.filter(({ direction }) => direction === 'inbound').at(-1);
  const customer = lastInbound?.from ?? ordered[0].to[0] ?? { name: '', email: '' };
  const lowerMailbox = mailbox.toLowerCase();
  const participants = [...new Set(ordered.flatMap(({ from, to, cc }) => [from, ...to, ...cc])
    .map(({ email }) => String(email).toLowerCase())
    .filter((email) => email && email !== lowerMailbox))];
  const subject = ordered[0].subject || last.subject || '';
  return {
    subject,
    customerEmail: String(customer.email ?? '').toLowerCase(),
    customerName: customer.name || '',
    participants,
    snippet: snippetOf(last.text || last.quoted),
    lastMessageAt: last.sentAt,
    inInbox: ordered.some(({ labelIds }) => labelIds.includes('INBOX')),
    unread: ordered.some(({ labelIds }) => labelIds.includes('UNREAD')),
    automated: Boolean(lastInbound?.automated),
    messageCount: ordered.length,
    searchText: [customer.name, customer.email, subject].filter(Boolean).join(' ').toLowerCase(),
  };
}

export function createStaffMailSync({ models, gmail, mailbox, topicName, alerts, logger, now = () => new Date() }) {
  const { MailThread, MailMessage, MailState } = models;
  const db = MailThread.db;
  const scope = { mailbox };

  const ensureState = () => MailState.updateOne(scope, { $setOnInsert: { ...scope, lockedUntil: null, rerun: false } }, { upsert: true })
    .catch((err) => { if (err.code !== 11000) throw err; });

  async function hideThread(gmailThreadId) {
    await MailThread.updateOne({ ...scope, gmailThreadId }, { $set: { inInbox: false, unread: false } });
  }

  async function hydrateBodies(message) {
    const pending = [];
    const visit = (part) => {
      if (!part) return;
      if (!part.filename && /^text\/(plain|html)$/.test(part.mimeType ?? '') && part.body?.attachmentId && !part.body.data) pending.push(part);
      for (const child of part.parts ?? []) visit(child);
    };
    visit(message.payload);
    for (const part of pending) {
      const bytes = await gmail.getAttachment({ messageId: message.id, attachmentId: part.body.attachmentId });
      part.body = { ...part.body, data: bytes.toString('base64url') };
    }
    return message;
  }

  async function syncThread(gmailThreadId, { alert = true } = {}) {
    let thread;
    try {
      thread = await gmail.getThread(gmailThreadId);
    } catch (err) {
      if (err.httpStatus === 404) return hideThread(gmailThreadId);
      throw err;
    }
    const visible = (thread.messages ?? []).filter(({ labelIds = [] }) => !labelIds.some((label) => hiddenLabels.includes(label)));
    const parsed = [];
    for (const message of visible) parsed.push(parseGmailMessage(await hydrateBodies(message), mailbox));
    if (!parsed.length) return hideThread(gmailThreadId);
    const fields = threadFields(parsed, mailbox);
    const known = await MailThread.exists({ ...scope, gmailThreadId });
    if (!known && !fields.inInbox) return null;

    await db.transaction(async (session) => {
      const stored = await MailThread.findOneAndUpdate({ ...scope, gmailThreadId }, {
        $set: fields, $setOnInsert: { ...scope, gmailThreadId },
      }, { upsert: true, returnDocument: 'after', session }).lean();
      for (const message of parsed) {
        const { labelIds, ...rest } = message;
        const result = await MailMessage.updateOne({ ...scope, gmailMessageId: message.gmailMessageId }, {
          $set: { labelIds, threadId: stored._id },
          $setOnInsert: { ...scope, ...rest, sendState: message.direction === 'outbound' ? 'sent' : undefined },
        }, { upsert: true, session });
        if (!alert || result.upsertedCount !== 1 || message.direction !== 'inbound' || message.automated || !labelIds.includes('INBOX')) continue;
        await alerts?.enqueue({
          key: `mail-message:${result.upsertedId}`,
          body: `New email from ${message.from.name || message.from.email || 'a customer'}`,
          data: { type: 'mailThread', id: String(stored._id) },
        }, { session });
      }
      await MailMessage.deleteMany({
        ...scope, threadId: stored._id, gmailMessageId: { $type: 'string', $nin: parsed.map(({ gmailMessageId }) => gmailMessageId) },
      }, { session });
    });
    return gmailThreadId;
  }

  async function extendLease() {
    await MailState.updateOne(scope, { $set: { lockedUntil: new Date(+now() + leaseMs) } });
  }

  async function backfillPass({ alert }) {
    const { historyId } = await gmail.getProfile();
    const seen = new Set();
    let pageToken;
    do {
      const page = await gmail.listThreads({ labelIds: ['INBOX'], pageToken });
      for (const { id } of page.threads) {
        seen.add(id);
        await syncThread(id, { alert });
        await extendLease();
      }
      pageToken = page.nextPageToken;
    } while (pageToken);
    const stale = await MailThread.find({ ...scope, inInbox: true, gmailThreadId: { $nin: [...seen] } }).select('gmailThreadId').lean();
    for (const { gmailThreadId } of stale) {
      await syncThread(gmailThreadId, { alert });
      await extendLease();
    }
    await MailState.updateOne(scope, { $set: { historyId, lastSyncedAt: now() } });
    return seen.size + stale.length;
  }

  async function historyPass(startHistoryId) {
    const touched = new Set();
    let newest = startHistoryId;
    let pageToken;
    try {
      do {
        const page = await gmail.history({ startHistoryId, pageToken });
        for (const entry of page.history) {
          for (const kind of ['messagesAdded', 'labelsAdded', 'labelsRemoved']) {
            for (const change of entry[kind] ?? []) if (change.message?.threadId) touched.add(change.message.threadId);
          }
        }
        if (page.historyId) newest = String(page.historyId);
        pageToken = page.nextPageToken;
        await extendLease();
      } while (pageToken);
    } catch (err) {
      if (err.httpStatus !== 404) throw err;
      logger?.warn('[mail] history expired, running a full sync');
      return backfillPass({ alert: true });
    }
    for (const id of touched) {
      await syncThread(id);
      await extendLease();
    }
    await MailState.updateOne({ ...scope, historyId: startHistoryId }, { $set: { historyId: newest, lastSyncedAt: now() } });
    return touched.size;
  }

  const acquire = () => {
    const at = now();
    return MailState.findOneAndUpdate(
      { ...scope, $or: [{ lockedUntil: null }, { lockedUntil: { $lte: at } }] },
      { $set: { lockedUntil: new Date(+at + leaseMs), rerun: false } },
      { returnDocument: 'after' },
    ).lean();
  };

  async function withLease(pass) {
    await ensureState();
    let held = await acquire();
    if (!held) {
      await MailState.updateOne(scope, { $set: { rerun: true } });
      held = await acquire();
      if (!held) return { synced: 0, skipped: 'locked' };
    }
    let synced = 0;
    try {
      for (;;) {
        const state = await MailState.findOne(scope).lean();
        synced += await pass(state);
        const released = await MailState.updateOne({ ...scope, rerun: { $ne: true } }, { $set: { lockedUntil: null } });
        if (released.modifiedCount === 1) break;
        await MailState.updateOne(scope, { $set: { rerun: false, lockedUntil: new Date(+now() + leaseMs) } });
      }
    } catch (err) {
      await MailState.updateOne(scope, { $set: { lockedUntil: null } });
      throw err;
    }
    return { synced };
  }

  const syncHistory = () => withLease((state) => (state?.historyId ? historyPass(state.historyId) : backfillPass({ alert: false })));
  const backfill = () => withLease(() => backfillPass({ alert: false }));

  async function ensureWatch({ force = false } = {}) {
    await ensureState();
    const state = await MailState.findOne(scope).lean();
    if (!force && state?.watchExpiresAt && state.watchExpiresAt - now() > renewBeforeMs) return false;
    const { expiration } = await gmail.watch({ topicName });
    await MailState.updateOne(scope, { $set: { watchExpiresAt: expiration } });
    return true;
  }

  async function syncIfStale(ms = 60_000) {
    const state = await MailState.findOne(scope).lean();
    if (state?.lastSyncedAt && now() - state.lastSyncedAt < ms) return { synced: 0, skipped: 'fresh' };
    return syncHistory();
  }

  return { syncThread, syncHistory, backfill, ensureWatch, syncIfStale };
}
