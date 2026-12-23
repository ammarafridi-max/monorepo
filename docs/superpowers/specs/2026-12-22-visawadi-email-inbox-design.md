# VisaWadi email inbox in the staff app

## Intent

Staff read and reply to customer emails sent to info@visawadi.com from their phones, in the Travl Staff app, without opening Gmail. Gmail stays the source of truth: everything done in the app shows up in Gmail, and everything done in Gmail shows up in the app.

The whole VisaWadi team uses it. Every VisaWadi staff member sees every email in the inbox. Access is limited by organisation (VisaWadi membership), the same as WhatsApp chats; there is no per-email permission.

## Goals

- An Email inbox in the app listing info@ threads that are in Gmail's Inbox, newest first.
- Open a thread, read every message in it, open attachments.
- Reply from the app. The reply is a normal Gmail reply in the same thread and appears in Gmail's Sent folder.
- Archive from the app, which archives in Gmail.
- Read and unread stay in step both ways.
- New emails reach the app within seconds. Emails from real people trigger a push notification, like WhatsApp messages; automated mail does not.
- An email thread links to the VisaWadi lead with the same email address, like WhatsApp chats link by phone.

## Non-goals

- No filtering. Everything in the Inbox shows. Archived threads are hidden. The user decided this.
- No composing a new email from scratch. Replies only.
- No drafts, labels (other than Inbox and Unread), starring, snoozing, spam or trash actions.
- No other mailboxes and no other brands.
- No HTML rendering. Emails show as text.

## Anti-goals

- A reply sent twice because the app retried. Sending must be idempotent.
- The app and Gmail disagreeing about what is archived or read for more than a minute.
- A new Android or iOS build being needed. The work ships as an OTA update, so no new native dependencies in the app.

## Constraints

- info@visawadi.com is its own licensed Google Workspace user (not an alias or group), and the user is a Workspace admin.
- The Android runtime fingerprint (696f6fe5) must not change: no native deps, no `package.json` script changes, no `app.config.js` changes.
- The VisaWadi backend runs with `min_machines_running = 1`, so an in-process `node-cron` job runs reliably (the visa reminder cron already does).
- Secrets live only in Fly secrets. Nothing in `fly.visawadi-backend.toml`.
- No code comments, per CLAUDE.md.
- External clients are DI-based integration packages (`createXClient(...)`), injected at the composition root.

## Approaches

Filtering, discussed with the user:

1. Automatic filter that hides automated mail, with a "Hide sender" action. Rejected by the user.
2. Only threads with a Gmail label the user maintains. Rejected: new enquiries wouldn't appear until labelled.
3. Only senders who are already leads. Rejected: misses every new enquiry.
4. **Chosen: no filter. Show what is in Gmail's Inbox, hide archived.** Staff are trusted with all email; the sensitive data they must not see lives elsewhere (dummy ticket records), not in this mailbox.

How the backend reaches the mailbox (my call):

1. **Chosen: OAuth refresh token for info@ only**, from a Google Cloud OAuth client whose consent screen is set to Internal. Internal apps need no Google verification. The token can only reach info@.
2. Service account with domain-wide delegation. Rejected: the key could impersonate any mailbox in the domain, a bigger blast radius than needed for one inbox.
3. IMAP with an app password. Rejected: no push, no thread ids, and app passwords are being phased out.

How new mail arrives (my call):

1. **Chosen: Gmail `users.watch` to a Pub/Sub topic with a push subscription to the backend**, then `history.list` from the stored `historyId`. Seconds of latency.
2. Polling every minute. Rejected: slower and wasteful; kept only as a fallback sync when the app opens the list.

## Design

### Integration package: `packages/integrations/gmail`

`createGmailClient({ clientId, clientSecret, refreshToken, mailbox, timeoutMs })`, using `fetch` and no Google SDK. It caches the access token until shortly before expiry. Methods:

- `watch({ topicName })` returns `{ historyId, expiration }`. Watches label `INBOX` only.
- `history({ startHistoryId, pageToken })`, wrapping `users.history.list` with `historyTypes` messageAdded, labelAdded and labelRemoved.
- `listThreads({ labelIds, after, pageToken })`, used for the first backfill and for recovery.
- `getThread(id)`, with `format=full`.
- `getAttachment({ messageId, attachmentId })`.
- `modifyThread({ id, addLabelIds, removeLabelIds })`, used for archive (remove `INBOX`) and read (remove `UNREAD`).
- `send({ raw, threadId })`, where `raw` is a base64url MIME message.

Errors carry the HTTP status and Google's message, like the WhatsApp client. Scope: `https://www.googleapis.com/auth/gmail.modify` (read, change labels, send).

### Backend: `apps/visawadi-backend/src/inbox/mail-*.js`

The email inbox lives beside the WhatsApp inbox and reuses its sessions, auth and alerts. It is enabled only when the Gmail config is complete, the same way `createStaffInbox` checks its own config.

New models, scoped by `mailbox`:

- `mail-inbox-thread`: `gmailThreadId` (unique), `subject`, `customerEmail`, `customerName`, `participants`, `snippet`, `lastMessageAt`, `inInbox` (Gmail has `INBOX`), `unread` (any message has `UNREAD`), `automated`, `messageCount`. Indexed by `inInbox` and `lastMessageAt`.
- `mail-inbox-message`: `gmailMessageId` (unique), `threadId`, `direction` (`inbound` when the sender is not info@), `from`, `to`, `cc`, `subject`, `sentAt`, `text`, `quoted` (the quoted earlier text split off, collapsed in the app), `attachments[{ attachmentId, filename, mimeType, bytes }]`, `sentBy` (staff user, for app replies), `clientRequestId` (unique, partial).
- `mail-inbox-state`: one document holding `historyId`, `watchExpiresAt`, `lockedUntil` and `lastSyncedAt`.

Sync:

- `syncThread(gmailThreadId)` fetches the thread and upserts the thread and its messages. It's idempotent, so running it twice is harmless.
- `syncHistory()` reads history from the stored `historyId` and calls `syncThread` for every thread touched, then saves the new `historyId`. If Google says the `historyId` is too old (404), it falls back to `backfill()`.
- `backfill()` syncs every thread currently in the Inbox (paged, no date limit, so un-archived old threads still show) and marks local threads missing from the Inbox as `inInbox: false`.
- Push endpoint `POST /api/gmail/push/:token` takes the Pub/Sub message, compares `:token` to a Fly secret with `timingSafeEqual`, and runs `syncHistory()`. It always answers 204 once the token checks out, so Pub/Sub does not retry storms.
- The backend may run more than one machine, so sync never relies on an in-process lock. `syncHistory()` takes a short Mongo lease on `mail-inbox-state` (`lockedUntil`, set with a conditional update) and saves the new `historyId` with a compare-and-set against the one it started from. A sync that cannot take the lease returns; the holder re-reads history before releasing, so nothing is missed. Message inserts are idempotent on `gmailMessageId`, so an alert is only enqueued by the insert that wins.
- `node-cron` daily at 04:00 (on every machine; `watch()` is idempotent and the sync takes the lease) Asia/Dubai calls `watch()` (it expires after 7 days) and `syncHistory()`. `prepare()` calls `watch()` on boot if the stored expiry is under 2 days away or missing.
- The app's list request runs `syncHistory()` if the last sync is over 60 seconds old, as a fallback when a push was missed.

Body text: use the `text/plain` part. If there is only HTML, convert it to text on the backend (strip tags, keep line breaks and links). Split quoted history at the first `On ... wrote:` line or `>`-prefixed block into `quoted`.

Push notification: only for email from real people. A message is automated, and does not notify, when any of these hold: the sender local part matches `no-?reply|do-?not-?reply|mailer-daemon|postmaster|notifications?|alerts?|bounce`; it has a `List-Unsubscribe` or `List-Id` header; `Precedence` is `bulk`, `list` or `junk`; `Auto-Submitted` is anything but `no`; or Gmail labelled it `CATEGORY_PROMOTIONS`, `CATEGORY_SOCIAL`, `CATEGORY_UPDATES` or `CATEGORY_FORUMS`. Store the result as `automated` on the message and on the thread (true when its latest inbound message is automated). The user decided this. Automated threads still show in the list.

A new inbound message from a real person whose thread is in the Inbox enqueues `alerts.enqueue({ key: 'mail-message:<id>', body: 'New email from <name>', data: { type: 'mailThread', id } })`, inside the same transaction as the insert, like WhatsApp.

Routes, under `/api/staff-inbox` behind `sessions.protect`:

- `GET /mail/threads?cursor=&unread=1&q=` lists Inbox threads only (`inInbox: true`), newest first. `q` matches sender name, email or subject.
- `GET /mail/threads/:id` returns the thread with its messages and the linked lead (matched by `customerEmail` against `VisaLead.email`, lowercased).
- `PATCH /mail/threads/:id/read` removes `UNREAD` in Gmail, then updates locally.
- `POST /mail/threads/:id/archive` removes `INBOX` in Gmail, then sets `inInbox: false`.
- `POST /mail/threads/:id/replies` takes `{ text, clientRequestId, attachments? }`.
- `GET /mail/threads/:id/messages/:messageId/attachments/:attachmentId` streams the attachment from Gmail with its content type and filename.

Replying:

- Reply to all: To is the last inbound message's sender (or `Reply-To` if set), and Cc is the other To and Cc addresses minus info@.
- Subject is `Re: <subject>` unless it already starts with `Re:`.
- Headers: `In-Reply-To` and `References` from the last message's `Message-ID`. From is `VisaWadi <info@visawadi.com>`.
- Body: the staff text, then a sign-off line with the staff member's first name and `VisaWadi`. The staff name comes from the session user. (My call; Gmail's own signature is not applied through the API.)
- Attachments: files picked in the app, up to 16 MB total, sent as multipart MIME. The app already has a file and photo picker for WhatsApp.
- Idempotency: `clientRequestId` is reserved first (unique index). A retry with the same id returns the stored message and never sends again. If Gmail send fails, the reservation is marked failed and the app can retry with a new id.
- After sending, `syncThread` stores the sent message from Gmail, so the app shows exactly what Gmail has.

### App: `apps/staff-inbox-mobile`

- The VisaWadi Chat tab gets a two-option switch at the top: WhatsApp and Email. The tab badge counts unread WhatsApp chats plus unread email threads that are not `automated`.
- `MailInbox.js`: a `ListScreen` of threads with an unread dot, sender name, subject, snippet and time, plus search and an Unread chip. Swiping or long-pressing gives Archive.
- `MailThread.js`: a header with the subject and an archive button, the lead card when linked (reusing the WhatsApp contact card's lead link), and the messages as full-width cards (sender, time, recipients, text, "Show quoted text", attachment chips). The last card is expanded and earlier ones are collapsed to one line. A reply composer at the bottom with a text box, attach button and send.
- Opening a thread marks it read.
- A push with `type: 'mailThread'` opens the thread.
- Text only, no WebView. Links in text are tappable with the existing link handling.
- Ships as an OTA update. No native deps.

## Setup the user does once

1. In Google Cloud, create a project, enable the Gmail API and Pub/Sub, and set the OAuth consent screen to Internal.
2. Create an OAuth client and get a refresh token for info@visawadi.com with the `gmail.modify` scope. (I provide a one-off script under `scripts/` or an automations helper that prints nothing secret to the terminal and writes the token straight to a Fly secret.)
3. Create a Pub/Sub topic and grant `gmail-api-push@system.gserviceaccount.com` the Publisher role on it.
4. Create a push subscription to `https://<visawadi backend>/api/gmail/push/<token>`.
5. Set the Fly secrets: client id, client secret, refresh token, push token. The topic name and mailbox go in `fly.visawadi-backend.toml`, since they are not secret.

## Tests

In `apps/visawadi-backend/test/`, with a fake Gmail client like the fake WhatsApp graph:

- History sync upserts threads, handles archive and unarchive, and handles 404 recovery.
- The push token is rejected when wrong.
- Reply builds correct headers and recipients, and a duplicate `clientRequestId` sends once.
- Archive and read call Gmail before updating locally, and a Gmail failure leaves local state unchanged.
- HTML to text and quote splitting.

In `apps/staff-inbox-mobile/test/`, pure helpers: recipient display, quote collapse, and the sign-off text.

## Left to the builder

- Exact HTML-to-text approach (a small hand-written converter or the `html-to-text` package on the backend).
- Page size and cursor format, matching the WhatsApp list.
- Visual details of the switch and cards, following the existing app styles and the low-noise preference.
