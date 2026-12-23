import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import { createStaffMailModels } from '@travel-suite/backend-app/staff-mail/models';
import { createStaffMailSync } from '@travel-suite/backend-app/staff-mail/sync';
import { createFakeGmail } from './fixtures/fake-gmail.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };
const mailbox = 'info@visawadi.test';
const quiet = { info() {}, warn() {}, error() {} };

async function setup(t) {
  if (!/^mongodb:\/\/(localhost|127\.0\.0\.1):\d+\//.test(uri ?? '')) throw new Error('Use a dedicated local MongoDB replica set.');
  const db = await mongoose.createConnection(uri, { dbName: `mail_sync_${randomUUID().replaceAll('-', '')}`, serverSelectionTimeoutMS: 5000 }).asPromise();
  t.after(async () => { await db.dropDatabase(); await db.close(); });
  const models = createStaffMailModels(db);
  await Promise.all(Object.values(models).map(async (model) => { await model.createCollection(); await model.createIndexes(); }));
  const alertRows = db.collection('test_alerts');
  const alerts = {
    async enqueue(alert, { session } = {}) { await alertRows.insertOne({ ...alert }, { session }); },
  };
  const fake = createFakeGmail({ mailbox });
  const make = (overrides = {}) => createStaffMailSync({ models, gmail: fake.gmail, mailbox, topicName: 'projects/p/topics/mail', alerts, logger: quiet, ...overrides });
  const inboxThreads = () => models.MailThread.find({ mailbox, inInbox: true }).sort({ lastMessageAt: -1 }).lean();
  return { db, models, fake, make, alertRows, inboxThreads };
}

test('backfill stores every INBOX thread regardless of age', fixtureOption, async (t) => {
  const { fake, make, inboxThreads, models, alertRows } = await setup(t);
  fake.deliver({ subject: 'Old enquiry', at: Date.now() - 400 * 86_400_000 });
  fake.deliver({ subject: 'New enquiry' });
  fake.deliver({ subject: 'Archived one', labelIds: ['CATEGORY_PERSONAL'] });
  await make().backfill();
  const threads = await inboxThreads();
  assert.deepEqual(threads.map(({ subject }) => subject), ['New enquiry', 'Old enquiry']);
  const state = await models.MailState.findOne({ mailbox }).lean();
  assert.ok(state.historyId);
  assert.equal(await alertRows.countDocuments(), 0);
});

test('the first sync of an existing inbox does not notify anyone', fixtureOption, async (t) => {
  const { fake, make, inboxThreads, alertRows } = await setup(t);
  for (let index = 0; index < 5; index += 1) fake.deliver({ subject: `Old ${index}`, at: Date.now() - 400 * 86_400_000 });
  await make().syncHistory();
  assert.equal((await inboxThreads()).length, 5);
  assert.equal(await alertRows.countDocuments(), 0);
});

test('mail missed during a history gap still notifies after recovery', fixtureOption, async (t) => {
  const { fake, make, alertRows } = await setup(t);
  const sync = make();
  await sync.backfill();
  fake.deliver({ subject: 'Missed' });
  fake.expireHistory();
  await sync.syncHistory();
  assert.equal(await alertRows.countDocuments(), 1);
});

test('a sync that loses the lease race to a holder that just released still runs', fixtureOption, async (t) => {
  const { fake, make, models, inboxThreads } = await setup(t);
  await make().backfill();
  fake.deliver({ subject: 'Arrived during release' });
  let first = true;
  const racing = new Proxy(models.MailState, {
    get(target, key) {
      if (key === 'findOneAndUpdate') {
        return (...args) => {
          if (first) {
            first = false;
            return { lean: async () => null };
          }
          return target.findOneAndUpdate(...args);
        };
      }
      const value = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  const sync = make({ models: { ...models, MailState: racing } });
  await sync.syncHistory();
  assert.equal((await inboxThreads()).length, 1);
  const state = await models.MailState.findOne({ mailbox }).lean();
  assert.equal(state.lockedUntil, null);
  assert.equal(state.rerun, false);
});

test('a large body Gmail stores as an attachment is fetched and shown as text', fixtureOption, async (t) => {
  const { fake, make, models } = await setup(t);
  const { threadId } = fake.deliver({ html: '<p>Long newsletter body</p>', bodyAsAttachment: true });
  const [stored] = fake.thread(threadId);
  stored.payload.parts = stored.payload.parts.filter((part) => part.mimeType !== 'text/plain');
  await make().backfill();
  const [message] = await models.MailMessage.find().lean();
  assert.equal(message.text, 'Long newsletter body');
  assert.deepEqual(message.attachments, []);
});

test('new inbound mail creates thread, message and one alert', fixtureOption, async (t) => {
  const { fake, make, inboxThreads, models, alertRows } = await setup(t);
  const sync = make();
  await sync.backfill();
  const { threadId } = fake.deliver({ from: 'Sara Ali <sara@example.test>', subject: 'Passport copy', text: 'Here it is' });
  const result = await sync.syncHistory();
  assert.equal(result.skipped, undefined);
  const [thread] = await inboxThreads();
  assert.equal(thread.gmailThreadId, threadId);
  assert.equal(thread.customerEmail, 'sara@example.test');
  assert.equal(thread.customerName, 'Sara Ali');
  assert.equal(thread.unread, true);
  assert.equal(thread.automated, false);
  assert.equal(thread.messageCount, 1);
  assert.equal(thread.snippet, 'Here it is');
  const messages = await models.MailMessage.find({ threadId: thread._id }).lean();
  assert.equal(messages.length, 1);
  assert.equal(messages[0].direction, 'inbound');
  const rows = await alertRows.find().toArray();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].key, `mail-message:${messages[0]._id}`);
  assert.equal(rows[0].body, 'New email from Sara Ali');
  assert.deepEqual(rows[0].data, { type: 'mailThread', id: String(thread._id) });
  await sync.syncHistory();
  await sync.syncThread(threadId);
  assert.equal(await alertRows.countDocuments(), 1);
});

test('automated mail is stored but not alerted', fixtureOption, async (t) => {
  const { fake, make, inboxThreads, alertRows } = await setup(t);
  const sync = make();
  await sync.backfill();
  fake.deliver({ from: 'Stripe <no-reply@stripe.test>', subject: 'Receipt' });
  fake.deliver({ from: 'News <news@x.test>', subject: 'Offers', headers: { 'List-Unsubscribe': '<mailto:u@x.test>' } });
  await sync.syncHistory();
  const threads = await inboxThreads();
  assert.equal(threads.length, 2);
  assert.ok(threads.every(({ automated }) => automated === true));
  assert.equal(await alertRows.countDocuments(), 0);
});

test('mail that arrives already archived is stored hidden and not alerted', fixtureOption, async (t) => {
  const { fake, make, inboxThreads, alertRows, models } = await setup(t);
  const sync = make();
  await sync.backfill();
  fake.deliver({ subject: 'Filtered away', labelIds: ['CATEGORY_PERSONAL'] });
  await sync.syncHistory();
  assert.equal((await inboxThreads()).length, 0);
  assert.equal(await alertRows.countDocuments(), 0);
  assert.equal(await models.MailThread.countDocuments(), 0);
});

test('labelRemoved INBOX hides the thread', fixtureOption, async (t) => {
  const { fake, make, inboxThreads } = await setup(t);
  const sync = make();
  await sync.backfill();
  const { threadId } = fake.deliver({ subject: 'To archive' });
  await sync.syncHistory();
  assert.equal((await inboxThreads()).length, 1);
  fake.archive(threadId);
  await sync.syncHistory();
  assert.equal((await inboxThreads()).length, 0);
  fake.unarchive(threadId);
  await sync.syncHistory();
  assert.equal((await inboxThreads()).length, 1);
});

test('UNREAD removal in Gmail clears unread', fixtureOption, async (t) => {
  const { fake, make, inboxThreads } = await setup(t);
  const sync = make();
  await sync.backfill();
  const { threadId } = fake.deliver({});
  await sync.syncHistory();
  fake.markRead(threadId);
  await sync.syncHistory();
  const [thread] = await inboxThreads();
  assert.equal(thread.unread, false);
});

test('a reply in the same thread updates snippet, count and customer', fixtureOption, async (t) => {
  const { fake, make, inboxThreads, alertRows } = await setup(t);
  const sync = make();
  await sync.backfill();
  const { threadId } = fake.deliver({ text: 'First question' });
  await sync.syncHistory();
  fake.deliver({ threadId, text: 'Follow up\n\nOn Mon, VisaWadi wrote:\n> earlier', subject: 'Re: Visa question' });
  await sync.syncHistory();
  const [thread] = await inboxThreads();
  assert.equal(thread.messageCount, 2);
  assert.equal(thread.snippet, 'Follow up');
  assert.equal(thread.subject, 'Visa question');
  assert.equal(await alertRows.countDocuments(), 2);
});

test('concurrent syncHistory calls store one message and enqueue one alert', fixtureOption, async (t) => {
  const { fake, make, models, alertRows } = await setup(t);
  const first = make();
  const second = make();
  await first.backfill();
  fake.deliver({ subject: 'Race' });
  fake.deliver({ subject: 'Race two' });
  await Promise.all([first.syncHistory(), second.syncHistory(), first.syncThread(fake.thread('thr-1') ? 'thr-1' : 'none').catch(() => {})]);
  assert.equal(await models.MailMessage.countDocuments(), 2);
  assert.equal(await alertRows.countDocuments(), 2);
  const state = await models.MailState.findOne({ mailbox }).lean();
  assert.equal(state.lockedUntil, null);
});

test('a sync that finds the lease taken makes the holder run again', fixtureOption, async (t) => {
  const { fake, make, models, inboxThreads } = await setup(t);
  const sync = make();
  await sync.backfill();
  await models.MailState.updateOne({ mailbox }, { $set: { lockedUntil: new Date(Date.now() + 60_000) } });
  fake.deliver({ subject: 'While locked' });
  assert.deepEqual(await sync.syncHistory(), { synced: 0, skipped: 'locked' });
  assert.equal((await models.MailState.findOne({ mailbox }).lean()).rerun, true);
  await models.MailState.updateOne({ mailbox }, { $set: { lockedUntil: new Date(Date.now() - 1000) } });
  await sync.syncHistory();
  assert.equal((await inboxThreads()).length, 1);
  assert.equal((await models.MailState.findOne({ mailbox }).lean()).rerun, false);
});

test('history 404 falls back to backfill', fixtureOption, async (t) => {
  const { fake, make, inboxThreads } = await setup(t);
  const sync = make();
  await sync.backfill();
  fake.deliver({ subject: 'Missed during outage' });
  fake.expireHistory();
  await sync.syncHistory();
  assert.deepEqual((await inboxThreads()).map(({ subject }) => subject), ['Missed during outage']);
  fake.deliver({ subject: 'After recovery' });
  await sync.syncHistory();
  assert.equal((await inboxThreads()).length, 2);
});

test('syncHistory with no stored state runs a backfill', fixtureOption, async (t) => {
  const { fake, make, inboxThreads } = await setup(t);
  fake.deliver({ subject: 'Before first sync' });
  await make().syncHistory();
  assert.equal((await inboxThreads()).length, 1);
});

test('a thread deleted in Gmail is hidden', fixtureOption, async (t) => {
  const { fake, make, inboxThreads, models } = await setup(t);
  const sync = make();
  await sync.backfill();
  const { threadId } = fake.deliver({});
  await sync.syncHistory();
  const error = new Error('Thread not found');
  error.httpStatus = 404;
  fake.failNext('getThread', error);
  await sync.syncThread(threadId);
  assert.equal((await inboxThreads()).length, 0);
  assert.equal(await models.MailThread.countDocuments(), 1);
});

test('ensureWatch renews only when expiry is under 2 days', fixtureOption, async (t) => {
  const { fake, make, models } = await setup(t);
  const sync = make();
  assert.equal(await sync.ensureWatch(), true);
  assert.equal(fake.watches.length, 1);
  assert.equal(await sync.ensureWatch(), false);
  assert.equal(fake.watches.length, 1);
  await models.MailState.updateOne({ mailbox }, { $set: { watchExpiresAt: new Date(Date.now() + 86_400_000) } });
  assert.equal(await sync.ensureWatch(), true);
  assert.equal(await sync.ensureWatch({ force: true }), true);
  assert.equal(fake.watches.length, 3);
  assert.deepEqual(fake.watches, ['projects/p/topics/mail', 'projects/p/topics/mail', 'projects/p/topics/mail']);
});

test('syncIfStale only syncs when the last sync is old enough', fixtureOption, async (t) => {
  const { fake, make, inboxThreads } = await setup(t);
  let now = Date.now();
  const sync = make({ now: () => new Date(now) });
  await sync.backfill();
  fake.deliver({});
  await sync.syncIfStale(60_000);
  assert.equal((await inboxThreads()).length, 0);
  now += 61_000;
  await sync.syncIfStale(60_000);
  assert.equal((await inboxThreads()).length, 1);
});
