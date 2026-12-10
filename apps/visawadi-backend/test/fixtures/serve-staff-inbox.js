import { createFixture, fixtureUser } from './staff-inbox.js';

const fixture = await createFixture({
  uri: process.env.VISAWADI_INBOX_TEST_MONGO_URI,
  port: 4040,
});
const { inbox, origin, envelope, incoming, postWebhook } = fixture;
const payload = envelope(incoming());
for (let delivery = 0; delivery < 2; delivery += 1) {
  const result = await postWebhook(payload);
  if (!result.ok) throw new Error('Fixture webhook failed');
}
let delivered = 0;
let read = 0;
const deliveredAt = new Map();
let sendingReceipt = false;
const timer = setInterval(async () => {
  if (sendingReceipt) return;
  const nextReadAt = deliveredAt.get(read + 1);
  const markRead = nextReadAt && Date.now() - nextReadAt >= 12_000;
  if (!markRead && fixture.sent.length <= delivered) return;
  const index = markRead ? read + 1 : delivered + 1;
  const body = envelope({
    statuses: [{
      id: `wamid.fixture-out-${index}`,
      status: markRead ? 'read' : 'delivered',
      timestamp: String(Math.floor(Date.now() / 1000)),
    }],
  });
  sendingReceipt = true;
  try {
    const result = await postWebhook(body);
    if (result.ok && markRead) {
      read = index;
      deliveredAt.delete(index);
    } else if (result.ok) {
      delivered = index;
      deliveredAt.set(index, Date.now());
    }
  } catch {
    return;
  } finally {
    sendingReceipt = false;
  }
}, 1500);
inbox.worker.start(fixture.server);
console.log(`Fixture API: ${origin} | Staff email: ${fixtureUser.email} | Fixture password: ${fixtureUser.password}`);
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    clearInterval(timer);
    await fixture.close();
  });
}
