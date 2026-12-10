import { randomUUID } from 'node:crypto';

const minute = 60_000;

export function createExpoPushClient({ accessToken, fetchImpl = fetch } = {}) {
  async function post(path, body) {
    const response = await fetchImpl(`https://exp.host/--/api/v2/push/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(accessToken && { Authorization: `Bearer ${accessToken}` }) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error('Push service unavailable');
    return (await response.json()).data;
  }

  return {
    send: (token, conversationId) => post('send', {
      to: token,
      title: 'VisaWadi Inbox',
      body: 'New WhatsApp message',
      data: { conversationId },
      channelId: 'inbox',
      sound: 'default',
      priority: 'high',
      ttl: 3600,
    }),
    receipt: async (id) => (await post('getReceipts', { ids: [id] }))[id],
  };
}

export function createPushWorker({ models: { PushJob, Session }, scope, sessions, push, logger }) {
  async function runOnce() {
    const now = new Date();
    const leaseId = randomUUID();
    const job = await PushJob.findOneAndUpdate({
      ...scope, doneAt: null, expiresAt: { $gt: now }, nextAttempt: { $lte: now },
    }, {
      $set: { leaseId, nextAttempt: new Date(+now + minute) },
      $inc: { attempts: 1 },
    }, { sort: { nextAttempt: 1 }, returnDocument: 'after' }).lean();
    if (!job) return false;

    const update = (fields) => PushJob.updateOne({ ...scope, _id: job._id, leaseId }, { $set: fields });
    const finish = () => update({ doneAt: new Date() });
    const retry = () => job.attempts >= 8 ? finish() : update({
      nextAttempt: new Date(Date.now() + Math.min(2 ** job.attempts * 10_000, 15 * minute)),
    });
    const session = await Session.findOne({ ...scope, _id: job.sessionId }).lean();
    if (!session?.pushToken || !await sessions.sessionUser(session)) {
      await finish();
      return true;
    }
    try {
      const result = job.receiptId ? await push.receipt(job.receiptId) :
        await push.send(session.pushToken, String(job.conversationId));
      if (result?.status === 'ok') {
        if (job.receiptId) await finish();
        else if (result.id) await update({
          receiptId: result.id, deliveredToProviderAt: new Date(), nextAttempt: new Date(Date.now() + 15 * minute),
        });
        else await retry();
      } else if (result?.details?.error === 'DeviceNotRegistered') {
        await Session.updateOne({ ...scope, _id: session._id, pushToken: session.pushToken }, { $unset: { pushToken: 1 } });
        await finish();
      } else if (!result || result.details?.error === 'MessageRateExceeded') {
        await retry();
      } else {
        logger.warn('[staff-inbox] Push service rejected a notification');
        await finish();
      }
    } catch {
      await retry();
    }
    return true;
  }

  function start(server) {
    let running = false;
    const timer = setInterval(async () => {
      if (running) return;
      running = true;
      try {
        for (let count = 0; count < 10; count += 1) {
          if (!await runOnce()) break;
        }
      } catch {
        logger.error('[staff-inbox] Push worker could not process jobs');
      } finally {
        running = false;
      }
    }, 5000);
    timer.unref();
    server.once('close', () => clearInterval(timer));
  }

  return { runOnce, start };
}
