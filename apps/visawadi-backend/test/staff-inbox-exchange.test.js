import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import test from 'node:test';
import { createStaffTokenSigner } from '@travel-suite/auth';
import { createApi } from '../../staff-inbox-mobile/src/api.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };
const pem = (key, type) => key.export({ type, format: 'pem' });

test('a staff token for this organization opens an inbox session', fixtureOption, async (t) => {
  const keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const stranger = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const fixture = await createFixture({ uri, staffTokenPublicKey: pem(keys.publicKey, 'spki') });
  t.after(() => fixture.close());
  const sign = createStaffTokenSigner({ privateKey: pem(keys.privateKey, 'pkcs8') });
  const forge = createStaffTokenSigner({ privateKey: pem(stranger.privateKey, 'pkcs8') });
  const operator = await fixture.AdminUser.findOne({ email: fixtureUser.email });
  const other = await fixture.AdminUser.findOne({ email: 'other@example.test' });
  const exchange = (token) => fetch(`${fixture.origin}/api/staff-inbox/session/exchange`, {
    method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  const opened = await exchange(sign(operator, 'visawadi').token);
  assert.equal(opened.status, 200);
  const { data } = await opened.json();
  assert.equal(data.user.email, fixtureUser.email);
  const session = await createApi({ origin: fixture.origin, token: data.token })('/session');
  assert.equal(session.user.email, fixtureUser.email);

  assert.equal((await exchange(sign(operator, 'mdt').token)).status, 401);
  assert.equal((await exchange(forge(operator, 'visawadi').token)).status, 401);
  assert.equal((await exchange(sign(other, 'visawadi').token)).status, 401);
  assert.equal((await exchange(null)).status, 401);
});
