import assert from 'node:assert/strict';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import { Router } from 'express';
import mongoose from 'mongoose';
import { createAuthRouter, createStaffTokenSigner, createStaffTokenVerifier } from '@travel-suite/auth';
import { createApp } from '@travel-suite/backend-app/app';
import { createStaffApp, createStaffOrganizations } from '../src/staff-app/index.js';

const uri = process.env.STAFF_APP_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set STAFF_APP_TEST_MONGO_URI to a local MongoDB' };
const quiet = { info() {}, warn() {}, error() {} };
const password = 'local-fixture-only';
const pem = (key, type) => key.export({ type, format: 'pem' });

async function createHub() {
  const db = await mongoose.createConnection(uri, {
    dbName: `staff_app_fixture_${randomUUID().replaceAll('-', '')}`, serverSelectionTimeoutMS: 5000,
  }).asPromise();
  const keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const publicKey = pem(keys.publicKey, 'spki');
  let code;
  const staffApp = createStaffApp({
    db,
    getAdminUser: () => AdminUser,
    organizationsOf: createStaffOrganizations({
      organizations: [{ key: 'travl', name: 'Travl' }, { key: 'visawadi', name: 'VisaWadi' }], home: 'travl',
    }),
    signStaffToken: createStaffTokenSigner({ privateKey: pem(keys.privateKey, 'pkcs8') }),
  });
  const { router: authRouter, mobileRouter, AdminUser } = createAuthRouter({
    db, organization: 'travl', jwtSecret: 'fixture-jwt', nodeEnv: 'test', logger: quiet,
    sendEmail: async ({ textContent }) => { code = /code is (\d{6})/.exec(textContent)[1]; },
    issueMobileSession: staffApp.sessions.issue, mobileAccess: staffApp.access, staffTokens: { publicKey },
  });
  const created = AdminUser.create([
    { email: 'manager@example.test', password, name: 'Manager', username: 'fixturemanager', role: 'admin',
      memberships: [{ organization: 'travl', role: 'admin' }, { organization: 'visawadi', role: 'agent' }] },
    { email: 'agent@example.test', password, name: 'Agent', username: 'fixtureagent', role: 'agent',
      memberships: [{ organization: 'visawadi', role: 'agent' }] },
    { email: 'outsider@example.test', password, name: 'Outsider', username: 'fixtureoutsider', role: 'agent',
      memberships: [{ organization: 'mdt', role: 'admin' }] },
  ]);
  await created.catch(async (error) => {
    await db.close();
    throw error;
  });
  const router = Router();
  router.use('/auth', authRouter);
  router.use('/staff-app', staffApp.router({ mobileRouter }));
  const app = createApp({ brandKey: 'travl', config: { nodeEnv: 'test', corsOrigins: [] }, router });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, { method = 'GET', body, token } = {}) => {
    const response = await fetch(`${origin}/api${path}`, {
      method,
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, data: (await response.json().catch(() => null))?.data };
  };
  const close = async () => {
    await new Promise((resolve) => server.close(resolve));
    await db.dropDatabase();
    await db.close();
  };
  return { call, close, publicKey, code: () => code, devices: staffApp.devices };
}

test('staff sign in once at the hub and get a pass for each of their organizations', fixtureOption, async (t) => {
  const hub = await createHub();
  t.after(() => hub.close());
  const { call } = hub;

  await call('/staff-app/session/otp/request', { method: 'POST', body: { email: 'manager@example.test' } });
  const signedIn = await call('/staff-app/session/otp/verify', { method: 'POST', body: { email: 'manager@example.test', code: hub.code() } });
  assert.equal(signedIn.status, 200);
  const { token } = signedIn.data;
  const session = await call('/staff-app/session', { token });
  assert.deepEqual(session.data.user.organizations, [
    { key: 'travl', name: 'Travl', role: 'admin' }, { key: 'visawadi', name: 'VisaWadi', role: 'agent' },
  ]);

  const pass = await call('/staff-app/organization-token', { method: 'POST', body: { organization: 'visawadi' }, token });
  assert.equal(pass.data.role, 'agent');
  const verified = createStaffTokenVerifier({ publicKey: hub.publicKey, organization: 'visawadi' })(pass.data.token);
  assert.equal(verified.id, String(session.data.user.id));
  assert.equal((await call('/staff-app/organization-token', { method: 'POST', body: { organization: 'mdt' }, token })).status, 403);

  const travlPass = await call('/staff-app/organization-token', { method: 'POST', body: { organization: 'travl' }, token });
  assert.equal((await call('/auth/me', { token: travlPass.data.token })).status, 200);
  assert.equal((await call('/auth/me', { token: pass.data.token })).status, 401);
  assert.equal((await call('/auth/me', { token })).status, 401);

  const phone = 'ExpoPushToken[fixture-phone]';
  assert.equal((await call('/staff-app/device', { method: 'PUT', body: { token: 'not-a-token' }, token })).status, 400);
  assert.equal((await call('/staff-app/device', { method: 'PUT', body: { token: phone } })).status, 401);
  assert.equal((await call('/staff-app/device', { method: 'PUT', body: { token: phone }, token })).status, 204);
  assert.equal((await call('/staff-app/device', { method: 'PUT', body: { token: phone }, token })).status, 204);
  const registered = await hub.devices.Device.find({ token: phone }).lean();
  assert.equal(registered.length, 1);
  assert.equal(String(registered[0].userId), String(session.data.user.id));
  assert.equal((await call('/staff-app/device', { method: 'DELETE', token })).status, 204);
  assert.equal(await hub.devices.Device.countDocuments(), 0);
  await call('/staff-app/device', { method: 'PUT', body: { token: phone }, token });

  assert.equal((await call('/staff-app/session', { method: 'DELETE', token })).status, 204);
  assert.equal(await hub.devices.Device.countDocuments(), 0);
  assert.equal((await call('/staff-app/session', { token })).status, 401);
});

test('staff without a hub role can still sign in, and outsiders cannot', fixtureOption, async (t) => {
  const hub = await createHub();
  t.after(() => hub.close());
  const agent = await hub.call('/staff-app/session/login', { method: 'POST', body: { email: 'agent@example.test', password } });
  assert.equal(agent.status, 200);
  assert.deepEqual(agent.data.user.organizations.map(({ key }) => key), ['visawadi']);
  const travl = await hub.call('/staff-app/organization-token', { method: 'POST', body: { organization: 'travl' }, token: agent.data.token });
  assert.equal(travl.status, 403);
  const outsider = await hub.call('/staff-app/session/login', { method: 'POST', body: { email: 'outsider@example.test', password } });
  assert.equal(outsider.status, 403);
});
