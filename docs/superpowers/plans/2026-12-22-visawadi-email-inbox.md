# VisaWadi Email Inbox Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** VisaWadi staff read, reply to and archive info@visawadi.com emails in the Travl Staff app, with Gmail kept in step both ways.

**Architecture:** A new `@travel-suite/gmail` integration client (fetch, OAuth refresh token for info@ only) is injected into a mail module inside `apps/visawadi-backend/src/inbox/`. That module mirrors Inbox threads into Mongo via Gmail push (Pub/Sub) plus `history.list`, and exposes `/api/staff-inbox/mail/*` routes behind the existing staff sessions. The app gets a WhatsApp / Email switch on the Chat tab, plus two screens.

**Tech Stack:** Node 22 ESM, Express 5, Mongoose 9, node-cron, `node --test`; Expo SDK 58 / React Native 0.88, lucide-react-native.

**Spec:** `docs/superpowers/specs/2026-12-22-visawadi-email-inbox-design.md`

## Global Constraints

- No code comments (root CLAUDE.md), except one-line invisible-constraint notes.
- Do not commit or push. Each task ends by running its tests; the user asks for commits separately.
- Secrets only in Fly secrets: `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_PUSH_TOKEN`. Non-secret `GMAIL_MAILBOX=info@visawadi.com` and `GMAIL_TOPIC=projects/<project>/topics/visawadi-mail` go in `fly.visawadi-backend.toml` `[env]`.
- Gmail scope is exactly `https://www.googleapis.com/auth/gmail.modify`.
- App: no new native deps, no `package.json` script changes, no `app.config.js` changes. The Android fingerprint must stay `696f6fe5f8aba6015a52e78a3cab0e1af5f13e99`.
- Brand neutrality: the gmail package must not name any brand.
- The backend may run several machines. Sync correctness never relies on in-process locks.
- Backend tests need the local replica set: `VISAWADI_INBOX_TEST_MONGO_URI='mongodb://127.0.0.1:27628/?replicaSet=inbox&directConnection=true'` (Docker container `visawadi-inbox-mongo`).
- Archived threads (no `INBOX` label) never appear in the list. There is no other filter.
- Push notifications and the badge only count non-`automated` threads.

## Review Focus

1. **The same Gmail message is delivered by two pushes at once on two machines.** Expect one stored message and one alert. *Test in Task 4:* `concurrent syncHistory calls store one message and enqueue one alert`.
2. **A staff member double-taps send, or the app retries after a timeout.** Expect exactly one Gmail send. *Test in Task 5:* `reply with a repeated clientRequestId sends once`.
3. **Someone archives in Gmail while the app is open.** The thread drops from the list on the next sync. *Test in Task 4:* `labelRemoved INBOX hides the thread`.
4. **The stored `historyId` is older than Gmail keeps (404).** Expect a full re-sync with nothing lost. *Test in Task 4:* `history 404 falls back to backfill`.
5. **An HTML-only email, or one with only a quoted reply chain.** The app shows readable text, never empty or raw tags. *Test in Task 2:* `html-only body becomes text` and `quote-only body keeps the quote as text`.

---

### Task 1: Gmail integration client

**Files:**
- Create: `packages/integrations/gmail/package.json` (name `@travel-suite/gmail`, same shape as `packages/integrations/whatsapp/package.json`, test script `node --test test/*.test.js`)
- Create: `packages/integrations/gmail/src/index.js`
- Test: `packages/integrations/gmail/test/client.test.js`
- Modify: root `CLAUDE.md` and `README.md` test tables (eighth tested workspace, its count, and "Covers: token refresh, request shapes, error mapping"). Also add `gmail` to the Integrations list (fourteen clients).

**Interfaces:**
- Produces: `createGmailClient({ clientId, clientSecret, refreshToken, mailbox, logger, timeoutMs, fetchImpl = fetch })` returning:
  - `watch({ topicName }) -> { historyId: string, expiration: Date }`. Body `{ topicName, labelIds: ['INBOX'], labelFilterBehavior: 'include' }`.
  - `history({ startHistoryId, pageToken }) -> { history: [], historyId, nextPageToken }`, with `historyTypes` messageAdded, labelAdded and labelRemoved.
  - `listThreads({ labelIds, pageToken }) -> { threads: [{ id }], nextPageToken }`
  - `getThread(id) -> GmailThread` (`format=full`)
  - `getAttachment({ messageId, attachmentId }) -> Buffer`
  - `modifyThread({ id, addLabelIds = [], removeLabelIds = [] })`
  - `send({ raw, threadId }) -> { id, threadId }`. `raw` is a base64url string.
- Errors: `Error` with `httpStatus` and Google's `error.message`, mirroring the WhatsApp client.

- [ ] **Step 1: Write failing tests** with a stub `fetchImpl` recording calls:
  - `refreshes the token once and reuses it until near expiry`: two calls give one POST to `https://oauth2.googleapis.com/token` with `grant_type=refresh_token`.
  - `scopes every call to the configured mailbox`: the URL contains `/gmail/v1/users/info%40example.test/`.
  - `watch sends INBOX filter and returns a Date expiration`.
  - `getAttachment decodes base64url to a Buffer`.
  - `maps a 404 to an error with httpStatus 404`.
- [ ] **Step 2:** Run `pnpm --filter @travel-suite/gmail test`. Expect FAIL (module missing).
- [ ] **Step 3:** Implement `createGmailClient`. Base URL is `https://gmail.googleapis.com/gmail/v1/users/${encodeURIComponent(mailbox)}`. Refresh the token when it has less than 60 s left.
- [ ] **Step 4:** Run the tests. Expect PASS.
- [ ] **Step 5:** Run `pnpm install` so the workspace links the new package, and confirm `pnpm --filter @travel-suite/gmail test` still passes.

### Task 2: Mail parsing and reply building (pure)

**Files:**
- Create: `apps/visawadi-backend/src/inbox/mail-format.js`
- Test: `apps/visawadi-backend/test/mail-format.test.js` (no Mongo)

**Interfaces:**
- Produces:
  - `parseGmailMessage(message, mailbox) -> { gmailMessageId, gmailThreadId, labelIds, direction: 'inbound'|'outbound', from: { name, email }, to: [{name,email}], cc: [...], replyTo: {name,email}|null, subject, sentAt: Date, messageIdHeader, references, text, quoted, attachments: [{ attachmentId, filename, mimeType, bytes }], automated: boolean }`
  - `htmlToText(html) -> string`
  - `splitQuoted(text) -> { text, quoted }`
  - `isAutomated({ from, headers, labelIds }) -> boolean`
  - `replyRecipients({ last, mailbox }) -> { to: [...], cc: [...] }`
  - `buildReply({ mailbox, fromName, to, cc, subject, inReplyTo, references, text, signOff, attachments: [{ filename, mimeType, buffer }] }) -> string` (base64url raw MIME)
  - `signOffFor(staffName) -> string`, giving `"\n\n<first name>\nVisaWadi"`, or `"\n\nVisaWadi"` when there is no name.

- [ ] **Step 1: Write failing tests:**
  - `plain part wins over html`
  - `html-only body becomes text`: `<p>Hi</p><p>See <a href="https://x.test">link</a></p>` gives `"Hi\n\nSee link (https://x.test)"`. No `<` remains.
  - `splits "On ... wrote:" history into quoted`
  - `quote-only body keeps the quote as text`: when splitting would leave `text` empty, `text` is the full body and `quoted` is `''`.
  - `direction is outbound when From is the mailbox, case-insensitive`
  - `isAutomated` true for each of these:
    - `no-reply@`, `noreply@`, `notifications@`, `mailer-daemon@` senders
    - a `List-Unsubscribe` header
    - a `List-Id` header
    - `Precedence: bulk`
    - `Auto-Submitted: auto-generated`
    - each of `CATEGORY_PROMOTIONS|SOCIAL|UPDATES|FORUMS`
  - `isAutomated` false for a plain person email with `CATEGORY_PERSONAL`.
  - `replyRecipients uses Reply-To, else From; cc is other To+Cc minus the mailbox and minus duplicates`
  - `buildReply sets Re: once, In-Reply-To, References chain, From "VisaWadi <mailbox>", UTF-8 subject encoding, and multipart/mixed when attachments exist`. Decode the base64url result and assert on the headers.
  - `signOffFor("Junaid Khan")` gives `"\n\nJunaid\nVisaWadi"`.
- [ ] **Step 2:** Run `cd apps/visawadi-backend && node --test test/mail-format.test.js`. Expect FAIL.
- [ ] **Step 3:** Implement. Body parts are base64url in `payload.parts` (recurse multipart). Attachments are parts with `body.attachmentId`. Encode the subject as `=?UTF-8?B?...?=` when it is not ASCII. Use one boundary per message from `randomUUID()`.
- [ ] **Step 4:** Run. Expect PASS.

### Task 3: Mail models

**Files:**
- Create: `apps/visawadi-backend/src/inbox/mail-models.js`

**Interfaces:**
- Produces: `createMailModels(db) -> { MailThread, MailMessage, MailState }`, registered with `getOrRegisterModel` as `mail-inbox-thread`, `mail-inbox-message` and `mail-inbox-state`. Every document has a `mailbox: String` scope.
  - **MailThread:**
    - Fields: `gmailThreadId`, `subject`, `customerEmail`, `customerName`, `participants: [String]`, `snippet`, `lastMessageAt`, `inInbox`, `unread`, `automated`, `messageCount`, `searchText` (lowercased name, email and subject).
    - Indexes: `{mailbox, gmailThreadId}` unique, and `{mailbox, inInbox, lastMessageAt:-1, _id:-1}`.
  - **MailMessage:**
    - Fields: the parse output fields, plus `threadId: ObjectId`, `sentBy: ObjectId`, `clientRequestId`, and `sendState: 'sending'|'sent'|'failed'`.
    - Indexes: `{mailbox, gmailMessageId}` unique partial (string), `{mailbox, clientRequestId}` unique partial (string), and `{mailbox, threadId, sentAt:1}`.
  - **MailState:** `{ mailbox (unique), historyId, watchExpiresAt, lockedUntil, lastSyncedAt }`.

No separate test. Task 4's tests exercise these models.

### Task 4: Sync engine

**Files:**
- Create: `apps/visawadi-backend/src/inbox/mail-sync.js`
- Create: `apps/visawadi-backend/test/fixtures/fake-gmail.js`
- Test: `apps/visawadi-backend/test/staff-mail-sync.test.js`

**Interfaces:**
- Consumes: Task 1 client methods, Task 2 `parseGmailMessage`, Task 3 models, `alerts.enqueue` (same shape as WhatsApp in `service.js:111`).
- Produces: `createMailSync({ models, gmail, mailbox, topicName, alerts, logger, now = () => new Date() })` returning:
  - `syncThread(gmailThreadId, { session })`
  - `syncHistory() -> { synced: number, skipped?: 'locked' }`
  - `backfill()`
  - `ensureWatch({ force = false })`. It calls `watch` when `force`, when no state exists, or when expiry is under 2 days away.
  - `syncIfStale(ms = 60_000)`
- `fake-gmail.js` exports `createFakeGmail({ mailbox })`. It holds an in-memory mailbox, has the same methods as the client, and has helpers `deliver({ from, subject, text, html, headers, labelIds, threadId })`, `archive(threadId)`, `markRead(threadId)` and `expireHistory()`, after which `history` throws `httpStatus 404`. It records `sent` and `modified`.

Algorithm notes, which the tests determine apart from these:
- **Lease:** `MailState.findOneAndUpdate({ mailbox, $or: [{lockedUntil: null}, {lockedUntil: {$lt: now}}] }, { lockedUntil: now+30s })`. If there's no match, return `{ skipped: 'locked' }` and set `pendingRerun` on state (`$set: { rerun: true }`). The holder loops while `rerun` is true, clearing it before each pass, then releases.
- **Thread upsert:** inbound messages are inserted with `insertOne`, ignoring 11000 errors. An alert is enqueued in the same transaction only when the insert succeeded, `direction === 'inbound'`, `!automated` and the thread has `INBOX`. The key is `mail-message:<_id>`, the body is `New email from <name or email>`, and `data` is `{ type: 'mailThread', id }`.
- **Thread fields** are recomputed from all its messages: `unread` if any message has `UNREAD`, `inInbox` if any has `INBOX`, and `automated` from the latest inbound message.
- **`historyId`** is saved with `updateOne({ mailbox, historyId: started }, { historyId: newest })`.

- [ ] **Step 1: Write failing tests**, using the existing Mongo fixture pattern (a dedicated DB per test, the `VISAWADI_INBOX_TEST_MONGO_URI` guard) and a recording `alerts` stub:
  - `backfill stores every INBOX thread regardless of age`: seed one 400-day-old thread and one new thread. Expect 2 in the inbox list query.
  - `new inbound mail creates thread, message and one alert`
  - `automated mail is stored but not alerted`
  - `labelRemoved INBOX hides the thread`: `fake.archive(id)`, then `syncHistory`, gives `inInbox: false`.
  - `UNREAD removal in Gmail clears unread`
  - `concurrent syncHistory calls store one message and enqueue one alert`: run `Promise.all` of two `createMailSync` instances on the same DB.
  - `history 404 falls back to backfill`
  - `ensureWatch renews only when expiry is under 2 days`
- [ ] **Step 2:** Run `node --test test/staff-mail-sync.test.js` with the env var. Expect FAIL.
- [ ] **Step 3:** Implement `mail-sync.js`.
- [ ] **Step 4:** Run. Expect PASS.

### Task 5: Mail service, routes and push endpoint

**Files:**
- Create: `apps/visawadi-backend/src/inbox/mail.js`, holding `createStaffMail`, the service and the router
- Test: `apps/visawadi-backend/test/staff-mail.test.js`
- Modify: `apps/visawadi-backend/test/fixtures/staff-inbox.js`. Accept `mail: true`, build `createStaffMail` with the fake Gmail, mount its router inside the staff-inbox router (after `sessions.protect`) and its push webhook, and return `{ mail, fakeGmail }`.

**Interfaces:**
- Consumes: Tasks 1 to 4. `sessions.protect` and `req.inboxUser` (`{ id, name }`) from `src/inbox/session.js`. `VisaLead` model.
- Produces: `createStaffMail({ db, config, gmail?, alerts, logger, VisaLead })` returning `null` unless `config.enabled`. It throws when `clientId`, `clientSecret`, `refreshToken`, `pushToken` (at least 24 chars), `mailbox` or `topicName` is missing. It returns `{ models, sync, service, router, push, attachment, prepare, pendingThreads }`.
  - `router` is an Express Router mounted at `/mail` inside the protected staff-inbox router:
    - `GET /mail/threads?cursor=&unread=1&q=` returns `{ items, nextCursor }`. Items have `{ id, subject, name, email, snippet, lastMessageAt, unread, automated, messageCount }` and only `inInbox: true` threads appear. It calls `sync.syncIfStale()` first, ignoring failures. The cursor matches the WhatsApp list's format.
    - `GET /mail/threads/:id` returns `{ thread, messages, lead: { id, name } | null }`. Messages are oldest first and exclude `sendState: 'failed'`. The lead comes from `VisaLead.findOne({ email: thread.customerEmail })`.
    - `PATCH /mail/threads/:id/read` calls `gmail.modifyThread` to remove `UNREAD`, then `syncThread`. It returns 204.
    - `POST /mail/threads/:id/archive` calls `gmail.modifyThread` to remove `INBOX`, then `syncThread`. It returns 204.
    - `POST /mail/threads/:id/replies` accepts JSON `{ text, clientRequestId }` or multipart with `file` fields (up to 16 MB in total, through the same multer limits pattern as `router.js`). It returns the stored message.
    - `GET /mail/threads/:id/messages/:messageId/attachments/:attachmentId` returns `{ url }`, a link to `GET /api/gmail/attachments/:ticket` where `ticket` is `base64url(JSON{m,a,exp}) + '.' + HMAC-SHA256(pushToken-derived key)` and expires after 5 minutes. The app opens it with `Linking`, which cannot send a bearer header.
  - `attachment` is an Express handler for `GET /api/gmail/attachments/:ticket`. It verifies the HMAC with `timingSafeEqual` and the expiry (404 otherwise), then streams the bytes with `Content-Type` and `Content-Disposition: inline; filename*=UTF-8''...` and `Cache-Control: no-store`.
  - `push` is an Express handler for `POST /api/gmail/push/:token`. It compares the token with `crypto.timingSafeEqual` (after checking lengths), returns 404 when the token is wrong, and otherwise returns 204 immediately and runs `sync.syncHistory()` without awaiting it, logging failures.
  - `pendingThreads()` counts threads with `{ inInbox: true, unread: true, automated: false }`.
- Reply flow:
  1. Insert `{ clientRequestId, sendState: 'sending' }`. On 11000, return the existing message (409 if it is still `sending`).
  2. Build with `replyRecipients` and `buildReply`, and sign off with `signOffFor(req.inboxUser.name)`.
  3. Call `gmail.send({ raw, threadId })`.
  4. On success, set `gmailMessageId` and `sendState: 'sent'`, then run `syncThread`.
  5. On failure, set `sendState: 'failed'` and throw `AppError('The email could not be sent. Try again.', 502)`.
- Text rules: trim it; 1 to 10,000 characters; otherwise 400.

- [ ] **Step 1: Write failing tests** (HTTP against the fixture, signed in like `staff-inbox.test.js`):
  - `lists only inbox threads, newest first, with unread filter and search`
  - `thread includes lead matched by email`
  - `read and archive change Gmail first; a Gmail failure leaves local state unchanged`
  - `reply goes to the right recipients in the same Gmail thread with the staff sign-off`
  - `reply with a repeated clientRequestId sends once`
  - `reply with an attachment sends multipart`
  - `attachment link streams bytes with content type; a tampered or expired ticket is 404`
  - `push with a wrong token is 404 and does not sync`
  - `push with the right token syncs new mail`
  - `routes require a staff session`
  - `pendingThreads ignores automated and archived threads`
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement `mail.js`.
- [ ] **Step 4:** Run the new tests and the full backend suite: `pnpm --filter @travel-suite/visawadi-backend test` with the env var. Expect all PASS, the 25 existing tests included.

### Task 6: Wire into the VisaWadi backend

**Files:**
- Modify: `apps/visawadi-backend/package.json`. Add `"@travel-suite/gmail": "workspace:*"`.
- Modify: `apps/visawadi-backend/src/utils/config.js`. Add `staffMail: { enabled: parseBool(process.env.STAFF_MAIL_ENABLED), mailbox, topicName, clientId, clientSecret, refreshToken, pushToken }` from the `GMAIL_*` env.
- Modify: `apps/visawadi-backend/src/routes/index.js`:
  - Export `staffMail = createStaffMail(...)`, only when `staffInbox` exists.
  - Mount `staffMail.router` inside the inbox router via a new `mail` option on `createInboxRouter`, placed after `sessions.protect`.
  - Change the `unreadChats` counter to `pendingChats() + (staffMail?.pendingThreads() ?? 0)`.
- Modify: `apps/visawadi-backend/src/inbox/router.js`. Accept an optional `mail` router and `router.use(mail)` after `protect`.
- Modify: `apps/visawadi-backend/src/app.js`. When `staffMail` exists, add the webhooks `{ method: 'post', path: '/api/gmail/push/:token', raw: false, handler: staffMail.push }` and `{ method: 'get', path: '/api/gmail/attachments/:ticket', raw: false, handler: staffMail.attachment }`.
- Modify: `apps/visawadi-backend/src/server.js`:
  - In `connect`, run `await staffMail?.prepare()`, which creates indexes, then `ensureWatch()`, then `syncHistory()`, or `backfill()` when there is no state.
  - In `onListening`, schedule `cron.schedule('0 4 * * *', () => staffMail.sync.ensureWatch({ force: true }).then(() => staffMail.sync.syncHistory()), { timezone: 'Asia/Dubai' })`, logging failures. It runs on every machine; the lease makes that safe.
- Modify: `fly.visawadi-backend.toml` `[env]`. Add `STAFF_MAIL_ENABLED = "false"`, `GMAIL_MAILBOX = "info@visawadi.com"` and `GMAIL_TOPIC = "projects/<project-id>/topics/visawadi-mail"`, with the project id filled in during setup. It stays `false` until the secrets are set.
- Test: add a case to `apps/visawadi-backend/test/staff-inbox-mount.test.js`: `mail routes mount under /api/staff-inbox/mail and push under /api/gmail/push`.

- [ ] **Step 1:** Write the mount test. Run it. Expect FAIL.
- [ ] **Step 2:** Make the wiring changes.
- [ ] **Step 3:** Run the full backend suite. Expect PASS.
- [ ] **Step 4:** Run `cd apps/visawadi-backend && STAFF_MAIL_ENABLED=false node -e "import('./src/routes/index.js')"` with dev env absent. Expect no throw from the mail config, since it is disabled.

### Task 7: Authorisation helper script

**Files:**
- Create: `packages/integrations/gmail/bin/authorize.mjs`
- Modify: `packages/integrations/gmail/package.json`. Add `"authorize": "node bin/authorize.mjs"`.

**Interfaces:**
- Usage lines at the top of the file are the allowed comment:
  `# pnpm --filter @travel-suite/gmail authorize -- --client-id <id> --app <fly-app> --mailbox info@visawadi.com`
- Behaviour:
  1. Read the client secret from a hidden prompt (no echo).
  2. Start a loopback server on `127.0.0.1:<random>`.
  3. Open the Google consent URL with `access_type=offline`, `prompt=consent`, the `gmail.modify` scope and `login_hint=<mailbox>`.
  4. Exchange the code and check that the token's mailbox matches by calling `users/me/profile`.
  5. Pipe `GMAIL_CLIENT_ID=...\nGMAIL_CLIENT_SECRET=...\nGMAIL_REFRESH_TOKEN=...\nGMAIL_PUSH_TOKEN=<randomBytes(32) hex>` into `fly secrets import --stage -a <app>` through stdin.
  6. Print only `Secrets staged for <app>` and the push URL with the token shown as `<GMAIL_PUSH_TOKEN>`.
- Never write tokens to disk or stdout.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Run `node packages/integrations/gmail/bin/authorize.mjs --help`. Expect the usage text and exit 0. It is not run for real until setup.

### Task 8: App helpers

**Files:**
- Create: `apps/staff-inbox-mobile/src/mailParts.js`
- Test: `apps/staff-inbox-mobile/test/mailParts.test.js`

**Interfaces:**
- Produces:
  - `senderLabel(thread) -> string`: the name, else the email.
  - `recipientsLine(message, mailbox) -> string`: for example `"to me, ahmed@x.test +1"`, where "me" means the mailbox.
  - `threadPreview(thread) -> string`: the subject, or `(no subject)`, plus the snippet.
  - `attachmentLabel({ filename, bytes }) -> string`: for example `"passport.pdf · 1.2 MB"`.
  - `collapsedLine(message) -> string`: the first line of text, at most 90 characters.

- [ ] **Step 1:** Write failing tests for each, including empty subject, missing name and the byte formatting thresholds (KB under 1 MB).
- [ ] **Step 2:** Run `cd apps/staff-inbox-mobile && pnpm test`. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expect PASS, the 24 existing tests included.

### Task 9: App screens and wiring

**Files:**
- Create: `apps/staff-inbox-mobile/src/MailInbox.js`
- Create: `apps/staff-inbox-mobile/src/MailThread.js`
- Modify: `apps/staff-inbox-mobile/src/Inbox.js`. Add a two-option segmented switch (WhatsApp, Email) at the top. Email renders `<MailInbox api openRecord />`. Remember the choice in component state only.
- Modify: `apps/staff-inbox-mobile/src/App.js`:
  - Add `'mailThread'` to `openableRecords.visawadi`.
  - Render `record.type === 'mailThread' ? <MailThread key id api goBack openRecord />`.
  - In `openTarget`, handle `type === 'mailThread'` by switching to the VisaWadi organization and opening the record.

**Interfaces:**
- Consumes: the Task 5 routes, the Task 8 helpers, and the existing `ListScreen`, `usePagedList`, `ui.js` (`Avatar`, `Chip`, `ErrorNote`, `Loading`, `Button`), `useStyles`/`useTheme`, `listTime`, the attachment picker used by `Conversation.js` (expo-document-picker and expo-image-picker, already installed), and `Linking`.
- MailInbox:
  - A list of rows: unread dot, sender, time, subject (bold when unread), and a one-line snippet.
  - Search box (`q`) and an Unread chip.
  - Long-press opens a one-item action sheet, Archive, using the existing `BottomSheet`. Archived rows are removed optimistically.
  - Empty state: "No emails in the inbox".
- MailThread:
  - Header: back, subject, and an Archive icon button (`Archive` from lucide), which archives and then calls `goBack`.
  - A lead link row when `lead` is set, opening `{ type: 'lead', id }`.
  - Message cards: the last one expanded, earlier ones collapsed to `collapsedLine`, and a tap toggles. Expanded cards show the sender, time, `recipientsLine`, the text (selectable), a "Show quoted text" toggle when `quoted`, and attachment chips. Tapping an attachment fetches its `{ url }` and opens it with `Linking.openURL`.
  - Composer: a multiline input, an attach button (up to 16 MB in total, chips with remove), and send with a `clientRequestId` from the existing helper in `Conversation.js`. On success, append the message and clear the composer. On failure, keep the text and show `ErrorNote`.
  - On mount, `PATCH read` when `thread.unread`.
- Low-noise styling. Match `Inbox.js` row spacing and the `TicketDetail` card style.

- [ ] **Step 1:** Implement the screens and wiring.
- [ ] **Step 2:** Run the theme check from `apps/staff-inbox-mobile/src`: `node /private/tmp/claude-501/s/258562653851/scratchpad/check-theme.cjs`. Expect clean. If the scratchpad file was cleared, ask before recreating it.
- [ ] **Step 3:** Run `cd apps/staff-inbox-mobile && pnpm test`. Expect PASS.
- [ ] **Step 4:** Run `npx expo export --platform android --output-dir /private/tmp/claude-501/s/258562653851/scratchpad/export-mail`. Expect it to bundle without errors.
- [ ] **Step 5:** Run `EXPO_PUBLIC_EAS_PROJECT_ID=debe455d-dd0d-47f1-b4d8-4f6305974096 npx expo-updates fingerprint:generate --platform android`. Expect hash `696f6fe5f8aba6015a52e78a3cab0e1af5f13e99`.

### Task 10: Setup and go-live (user and agent together; nothing runs without the user's go-ahead that turn)

- [ ] **Step 1 (user):** In Google Cloud:
  1. Create the project.
  2. Enable the Gmail API and Pub/Sub.
  3. Set the OAuth consent screen to Internal.
  4. Create an OAuth client of type Desktop.
  5. Create the topic `visawadi-mail`.
  6. Grant `gmail-api-push@system.gserviceaccount.com` the Pub/Sub Publisher role on it.
- [ ] **Step 2 (user):** Run the Task 7 script, signing in as info@.
- [ ] **Step 3 (user):** Create a push subscription to `https://api.visawadi.com/api/gmail/push/<GMAIL_PUSH_TOKEN>`.
- [ ] **Step 4 (agent, when asked):** Set `STAFF_MAIL_ENABLED = "true"` and the topic in the toml, then deploy from a clean worktree.
  - Verify `/health` returns 200.
  - Verify `/api/staff-inbox/mail/threads` returns 401 without a login.
  - Verify the logs show "MongoDB connected" and no mail errors.
- [ ] **Step 5 (agent, when asked):** Publish an OTA update with `pnpm update:pilot`, after checking the fingerprint.
- [ ] **Step 6 (user):** Send a test email to info@. Check that the push arrives, the email appears, a reply arrives and appears in Gmail Sent, and archiving it hides it in both places.
