import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const appPath = fileURLToPath(new URL('../src/app.js', import.meta.url));
const harness = `
  import { once } from 'node:events';
  const { default: app } = await import(process.env.FIXTURE_APP_PATH);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const health = await fetch(url + '/health');
  const inbox = await fetch(url + '/api/staff-inbox/session');
  const verify = await fetch(url + '/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=fixture-verify&hub.challenge=1729');
  const rawPost = await fetch(url + '/api/whatsapp/webhook', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  const stripe = await fetch(url + '/api/webhook', { method: 'POST' });
  const challenge = verify.ok ? await verify.text() : null;
  console.log('RESULT ' + JSON.stringify([health.status, inbox.status, verify.status, challenge, rawPost.status, stripe.status]));
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  process.exit(0);
`;

for (const enabled of [false, true]) {
  test(`VisaWadi entry point mounts inbox endpoints only when enabled (${enabled})`, () => {
    const output = execFileSync(process.execPath, ['--input-type=module', '-e', harness], {
      env: {
        PATH: process.env.PATH, NODE_ENV: 'test', FIXTURE_APP_PATH: appPath,
        JWT_SECRET: 'fixture-jwt', STRIPE_SECRET_KEY: 'fixture-stripe', STRIPE_WEBHOOK_SECRET: 'fixture-stripe-webhook',
        STAFF_INBOX_ENABLED: String(enabled), STAFF_INBOX_WABA_ID: '101', STAFF_INBOX_PHONE_NUMBER_ID: '102',
        STAFF_INBOX_WHATSAPP_ACCESS_TOKEN: 'fixture-graph',
        STAFF_INBOX_WHATSAPP_APP_SECRET: 'fixture-app', STAFF_INBOX_WHATSAPP_VERIFY_TOKEN: 'fixture-verify',
      }, encoding: 'utf8', timeout: 10_000, stdio: ['ignore', 'pipe', 'pipe'],
    });
    const outputLine = output.split('\n').find((line) => line.startsWith('RESULT '));
    const statuses = JSON.parse(outputLine.slice(7));
    assert.deepEqual(statuses.slice(0, 5), enabled ? [200, 401, 200, '1729', 403] : [200, 404, 404, null, 404]);
    assert.equal(statuses[5], 400);
  });
}

const mailHarness = `
  import { once } from 'node:events';
  const { default: app } = await import(process.env.FIXTURE_APP_PATH);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const threads = await fetch(url + '/api/staff-inbox/mail/threads');
  const push = await fetch(url + '/api/gmail/push/' + process.env.GMAIL_PUSH_TOKEN, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"message":{"data":"e30="}}',
  });
  const wrongPush = await fetch(url + '/api/gmail/push/not-the-token-not-the-token', { method: 'POST' });
  const ticket = await fetch(url + '/api/gmail/attachments/abc.def');
  console.log('RESULT ' + JSON.stringify([threads.status, push.status, wrongPush.status, ticket.status]));
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  process.exit(0);
`;

for (const enabled of [false, true]) {
  test(`mail routes mount under /api/staff-inbox/mail and push under /api/gmail/push only when enabled (${enabled})`, () => {
    const output = execFileSync(process.execPath, ['--input-type=module', '-e', mailHarness], {
      env: {
        PATH: process.env.PATH, NODE_ENV: 'test', FIXTURE_APP_PATH: appPath,
        JWT_SECRET: 'fixture-jwt', STRIPE_SECRET_KEY: 'fixture-stripe', STRIPE_WEBHOOK_SECRET: 'fixture-stripe-webhook',
        STAFF_INBOX_ENABLED: 'true', STAFF_INBOX_WABA_ID: '101', STAFF_INBOX_PHONE_NUMBER_ID: '102',
        STAFF_INBOX_WHATSAPP_ACCESS_TOKEN: 'fixture-graph',
        STAFF_INBOX_WHATSAPP_APP_SECRET: 'fixture-app', STAFF_INBOX_WHATSAPP_VERIFY_TOKEN: 'fixture-verify',
        STAFF_MAIL_ENABLED: String(enabled), GMAIL_MAILBOX: 'info@visawadi.test', GMAIL_TOPIC: 'projects/fixture/topics/mail',
        GMAIL_CLIENT_ID: 'fixture-client', GMAIL_CLIENT_SECRET: 'fixture-secret', GMAIL_REFRESH_TOKEN: 'fixture-refresh',
        GMAIL_PUSH_TOKEN: 'fixture-push-token-0123456789abcdef',
      }, encoding: 'utf8', timeout: 10_000, stdio: ['ignore', 'pipe', 'pipe'],
    });
    const outputLine = output.split('\n').find((line) => line.startsWith('RESULT '));
    assert.deepEqual(JSON.parse(outputLine.slice(7)), enabled ? [401, 204, 404, 404] : [401, 404, 404, 404]);
  });
}
