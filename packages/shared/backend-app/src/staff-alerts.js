import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { getOrRegisterModel } from '@travel-suite/utils/model';

const minute = 60_000;
const keepFor = 7 * 86_400_000;
const maxAttempts = 8;
const { ObjectId, Mixed } = mongoose.Schema.Types;

const deviceSchema = new mongoose.Schema({
  token: { type: String, required: true },
  userId: { type: ObjectId, required: true },
  sessionId: { type: ObjectId, required: true },
  channels: { type: [String], default: undefined },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });
deviceSchema.index({ token: 1 }, { unique: true });
deviceSchema.index({ sessionId: 1 });
deviceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const alertSchema = new mongoose.Schema({
  key: { type: String, required: true },
  body: { type: String, required: true },
  data: { type: Mixed, default: {} },
  skipUserIds: { type: [ObjectId], default: [] },
  attempts: { type: Number, default: 0 },
  nextAttempt: { type: Date, required: true },
  leaseId: String,
  fannedOutAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true },
}, { timestamps: true, minimize: false });
alertSchema.index({ key: 1 }, { unique: true });
alertSchema.index({ fannedOutAt: 1, nextAttempt: 1 });
alertSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const deliverySchema = new mongoose.Schema({
  alertId: { type: ObjectId, required: true },
  token: { type: String, required: true },
  userId: { type: ObjectId, required: true },
  channelId: String,
  attempts: { type: Number, default: 0 },
  nextAttempt: { type: Date, required: true },
  leaseId: String,
  receiptId: String,
  doneAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true },
});
deliverySchema.index({ alertId: 1, token: 1 }, { unique: true });
deliverySchema.index({ doneAt: 1, nextAttempt: 1 });
deliverySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const channelPattern = /^[a-z0-9]{1,40}$/;

export function pushChannels(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((key) => typeof key === 'string' && channelPattern.test(key)))].slice(0, 20);
}

export function isPushToken(token) {
  return typeof token === 'string' && /^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]{1,200}\]$/.test(token);
}

const onlyDuplicates = (err) => err?.code === 11000 || (err?.writeErrors?.length > 0 && err.writeErrors.every((entry) => (entry.code ?? entry.err?.code) === 11000));

export function createStaffDevices({ db }) {
  const Device = getOrRegisterModel(db, 'staff-app-device', deviceSchema);

  const register = async ({ token, userId, sessionId, expiresAt, channels = [] }) => {
    const write = () => Device.updateOne({ token }, { $set: { userId, sessionId, expiresAt, channels: pushChannels(channels) } }, { upsert: true });
    try {
      await write();
    } catch (err) {
      if (err.code !== 11000) throw err;
      await write();
    }
  };

  return {
    Device,
    register,
    unregister: (sessionId) => Device.deleteMany({ sessionId }),
  };
}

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
    send: (token, { title, body, data, channelId, image }) => post('send', {
      to: token, title, body, data, channelId: channelId ?? 'inbox', sound: 'default', priority: 'high', ttl: 3600,
      ...(image && { richContent: { image } }),
    }),
    receipt: async (id) => (await post('getReceipts', { ids: [id] }))[id],
  };
}

export function createStaffAlerts({ db, identityDb, organization, title, image, getAdminUser, roleOf, push, logger }) {
  const Alert = getOrRegisterModel(db, 'staff-alert', alertSchema);
  const Delivery = getOrRegisterModel(db, 'staff-alert-delivery', deliverySchema);
  const { Device } = createStaffDevices({ db: identityDb ?? db });
  const client = push ?? createExpoPushClient({});

  const enqueue = async ({ key, body, data = {}, skipUserIds = [] }, { session } = {}) => {
    const now = new Date();
    await Alert.updateOne({ key }, {
      $setOnInsert: {
        key, body: String(body).slice(0, 180), data: { ...data, organization }, skipUserIds, attempts: 0,
        nextAttempt: now, fannedOutAt: null, expiresAt: new Date(+now + keepFor),
      },
    }, { upsert: true, session });
  };

  const notify = async (alert) => {
    try {
      await enqueue(alert);
    } catch (err) {
      if (err.code !== 11000) logger?.error?.('[staff-alerts] Could not queue a staff alert', { key: alert.key, error: err.message });
    }
  };

  const claim = (Model, filter) => {
    const now = new Date();
    return Model.findOneAndUpdate({ ...filter, nextAttempt: { $lte: now }, expiresAt: { $gt: now } }, {
      $set: { leaseId: randomUUID(), nextAttempt: new Date(+now + minute) },
      $inc: { attempts: 1 },
    }, { sort: { nextAttempt: 1 }, returnDocument: 'after' }).lean();
  };

  const backoff = (attempts) => new Date(Date.now() + Math.min(2 ** attempts * 10_000, 15 * minute));

  async function fanOutOnce() {
    const alert = await claim(Alert, { fannedOutAt: null });
    if (!alert) return false;
    const mark = (fields) => Alert.updateOne({ _id: alert._id, leaseId: alert.leaseId }, { $set: fields });
    try {
      const devices = await Device.find({ expiresAt: { $gt: new Date() } }).select('token userId channels').lean();
      const userIds = [...new Set(devices.map(({ userId }) => String(userId)))];
      const users = userIds.length ? await getAdminUser().find({ _id: { $in: userIds }, status: { $ne: 'INACTIVE' } }) : [];
      const skipped = new Set((alert.skipUserIds ?? []).map(String));
      const allowed = new Set(users.filter((user) => roleOf(user) && !skipped.has(String(user._id))).map((user) => String(user._id)));
      const deliveries = devices.filter(({ userId }) => allowed.has(String(userId))).map(({ token, userId, channels }) => ({
        alertId: alert._id, token, userId, channelId: channels?.includes(organization) ? organization : 'inbox', attempts: 0, nextAttempt: new Date(), doneAt: null, expiresAt: alert.expiresAt,
      }));
      if (deliveries.length) {
        await Delivery.insertMany(deliveries, { ordered: false }).catch((err) => {
          if (!onlyDuplicates(err)) throw err;
        });
      }
      await mark({ fannedOutAt: new Date() });
    } catch (err) {
      if (alert.attempts >= maxAttempts) {
        logger?.error?.('[staff-alerts] Gave up on a staff alert', { key: alert.key, error: err.message });
        await mark({ fannedOutAt: new Date() });
      } else {
        await mark({ nextAttempt: backoff(alert.attempts) });
      }
    }
    return true;
  }

  async function deliverOnce() {
    const job = await claim(Delivery, { doneAt: null });
    if (!job) return false;
    const update = (fields) => Delivery.updateOne({ _id: job._id, leaseId: job.leaseId }, { $set: fields });
    const finish = () => update({ doneAt: new Date() });
    const retry = () => (job.attempts >= maxAttempts ? finish() : update({ nextAttempt: backoff(job.attempts) }));
    try {
      if (job.receiptId) {
        const receipt = await client.receipt(job.receiptId);
        if (receipt?.details?.error === 'DeviceNotRegistered') await Device.deleteOne({ token: job.token });
        if (receipt) await finish();
        else await retry();
        return true;
      }
      const [device, alert] = await Promise.all([
        Device.findOne({ token: job.token, userId: job.userId, expiresAt: { $gt: new Date() } }).select('_id').lean(),
        Alert.findById(job.alertId).lean(),
      ]);
      if (!device || !alert) {
        await finish();
        return true;
      }
      const result = await client.send(job.token, {
        title, body: alert.body, data: alert.data, channelId: job.channelId ?? 'inbox', ...(image && { image }),
      });
      if (result?.status === 'ok' && result.id) {
        await update({ receiptId: result.id, nextAttempt: new Date(Date.now() + 15 * minute) });
      } else if (result?.details?.error === 'DeviceNotRegistered') {
        await Device.deleteOne({ token: job.token });
        await finish();
      } else if (!result || result.details?.error === 'MessageRateExceeded') {
        await retry();
      } else {
        logger?.warn?.('[staff-alerts] Push service rejected a staff alert');
        await finish();
      }
    } catch {
      await retry();
    }
    return true;
  }

  async function runOnce() {
    let worked = false;
    for (let count = 0; count < 10 && await fanOutOnce(); count += 1) worked = true;
    for (let count = 0; count < 25 && await deliverOnce(); count += 1) worked = true;
    return worked;
  }

  async function prepare() {
    await Promise.all([Alert, Delivery, Device].map(async (model) => {
      await model.createCollection();
      await model.createIndexes();
    }));
  }

  function start(server) {
    let running = false;
    const timer = setInterval(async () => {
      if (running) return;
      running = true;
      try {
        await runOnce();
      } catch {
        logger?.error?.('[staff-alerts] Worker could not process alerts');
      } finally {
        running = false;
      }
    }, 5000);
    timer.unref();
    server?.once?.('close', () => clearInterval(timer));
  }

  return { Alert, Delivery, Device, enqueue, notify, runOnce, prepare, start };
}
