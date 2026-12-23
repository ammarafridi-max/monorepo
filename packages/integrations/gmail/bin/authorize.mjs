#!/usr/bin/env node
// Usage: pnpm --filter @travel-suite/gmail authorize -- --client-id <id> --app <fly-app> --mailbox <address> --push-base <https://api.example.com>
import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';

const usage = `Usage: pnpm --filter @travel-suite/gmail authorize -- --client-id <id> --app <fly-app> --mailbox <address> --push-base <https://api.example.com>

Signs in to Google as <address> with the gmail.modify scope, then stages these
Fly secrets on <fly-app> without printing them:
  GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_PUSH_TOKEN
The Pub/Sub push URL (<push-base>/api/gmail/push/<token>) is copied to the clipboard.`;

const scope = 'https://www.googleapis.com/auth/gmail.modify';

function fail(message) {
  console.error(message);
  process.exit(1);
}

function askHidden(prompt) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) return reject(new Error('Run this in an interactive terminal.'));
    process.stdout.write(prompt);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    let value = '';
    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\r' || char === '\n') {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off('data', onData);
          process.stdout.write('\n');
          return resolve(value);
        }
        if (char === '\u0003') {
          process.stdin.setRawMode(false);
          return reject(new Error('Cancelled.'));
        }
        if (char === '\u007f') value = value.slice(0, -1);
        else value += char;
      }
      return undefined;
    };
    process.stdin.on('data', onData);
    return undefined;
  });
}

function run(command, args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['pipe', 'ignore', 'inherit'] });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${command} exited with ${code}`))));
    child.stdin.end(input);
  });
}

async function waitForCode(server, state) {
  for (;;) {
    const [req, res] = await once(server, 'request');
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname !== '/') {
      res.writeHead(404).end();
      continue;
    }
    const error = url.searchParams.get('error');
    const code = url.searchParams.get('code');
    const ok = !error && code && url.searchParams.get('state') === state;
    res.writeHead(ok ? 200 : 400, { 'Content-Type': 'text/plain' }).end(ok ? 'Signed in. You can close this tab.' : 'Sign-in failed. Check the terminal.');
    if (!ok) throw new Error(error ? `Google returned: ${error}` : 'The sign-in response did not match this request.');
    return code;
  }
}

async function main() {
  const { values } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== '--'),
    options: {
      'client-id': { type: 'string' }, app: { type: 'string' }, mailbox: { type: 'string' },
      'push-base': { type: 'string' }, help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  const clientId = values['client-id'];
  const { app, mailbox } = values;
  const pushBase = values['push-base']?.replace(/\/$/, '');
  if (!clientId || !app || !mailbox || !/^https:\/\//.test(pushBase ?? '')) fail(usage);

  const clientSecret = await askHidden('OAuth client secret: ');
  if (!clientSecret) fail('No client secret given.');

  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const redirectUri = `http://127.0.0.1:${server.address().port}`;
  const state = randomBytes(16).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const consent = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  consent.search = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope, access_type: 'offline',
    prompt: 'consent', login_hint: mailbox, state, code_challenge: challenge, code_challenge_method: 'S256',
  }).toString();

  console.log(`Opening Google sign-in. Sign in as ${mailbox}.`);
  await run(process.platform === 'darwin' ? 'open' : 'xdg-open', [consent.toString()], '').catch(() => {
    console.log('Open this link in your browser:');
    console.log(consent.toString());
  });

  let code;
  try {
    code = await waitForCode(server, state);
  } finally {
    server.close();
  }

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri,
      grant_type: 'authorization_code', code_verifier: verifier,
    }).toString(),
  });
  const tokens = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokens.refresh_token) fail(`Google did not return a refresh token (${tokens.error ?? tokenResponse.status}).`);

  const profileResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const profile = await profileResponse.json().catch(() => ({}));
  if (String(profile.emailAddress ?? '').toLowerCase() !== mailbox.toLowerCase()) {
    fail(`You signed in as ${profile.emailAddress ?? 'an unknown account'}, not ${mailbox}. Nothing was saved.`);
  }

  const pushToken = randomBytes(32).toString('hex');
  const secrets = [
    `GMAIL_CLIENT_ID=${clientId}`,
    `GMAIL_CLIENT_SECRET=${clientSecret}`,
    `GMAIL_REFRESH_TOKEN=${tokens.refresh_token}`,
    `GMAIL_PUSH_TOKEN=${pushToken}`,
  ].join('\n');
  await run('fly', ['secrets', 'import', '--stage', '-a', app], `${secrets}\n`);
  console.log(`Secrets staged for ${app}. They apply on the next deploy.`);

  const pushUrl = `${pushBase}/api/gmail/push/${pushToken}`;
  await run('pbcopy', [], pushUrl).then(
    () => console.log('The Pub/Sub push URL is on your clipboard. Paste it as the push endpoint.'),
    () => console.log('Could not copy the push URL. Rerun this on a Mac to stage a new token and copy its URL.'),
  );
}

main().catch((err) => fail(err.message));
