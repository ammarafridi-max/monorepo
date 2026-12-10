# Travl Staff

The Travl Staff app is the mobile inbox and records app for staff across Travl's organizations. It currently connects to VisaWadi's Express API for chats, leads and applications. Staff sign in with an email code, and any active account with the VisaWadi `admin` or `agent` role can use it. The app stores a revocable, inbox-only bearer token in SecureStore. The existing web JWT cookie and write CSRF header continue to apply to web routes. Mobile sessions expire after seven days by default and are invalidated by a password change, account deactivation, or sign-out.

## Local fixture run

Use Node 22.13 or newer in the Node 22 line and pnpm 9.15.0. From the monorepo root:

```sh
pnpm install --frozen-lockfile
docker run --rm -d --name visawadi-inbox-mongo -p 127.0.0.1:27628:27017 mongo:8 --replSet inbox --bind_ip_all
docker exec visawadi-inbox-mongo mongosh --quiet --eval 'rs.initiate({_id:"inbox",members:[{_id:0,host:"localhost:27017"}]})'
export VISAWADI_INBOX_TEST_MONGO_URI='mongodb://127.0.0.1:27628/?replicaSet=inbox&directConnection=true'
pnpm --filter @travel-suite/visawadi-backend test
pnpm --filter @travel-suite/staff-inbox-mobile test
pnpm --filter @travel-suite/conversations test
pnpm --filter @travel-suite/whatsapp test
node apps/visawadi-backend/test/fixtures/serve-staff-inbox.js
```

Wait for MongoDB to elect a primary before starting the tests. The fixture API uses port 4040 and a disposable database. It starts with one inbound message from two identical signed webhook deliveries, accepts replies through a mock Graph client and emits a signed delivery update. It uses a mock mailer and push transport. Sign in as `operator@example.test` with the fixture password `local-fixture-only`. Keep the fixture API on loopback. Stop it with Ctrl-C and stop the dedicated MongoDB container with `docker stop visawadi-inbox-mongo`.

With Xcode and an iOS simulator available, from the monorepo root:

```sh
cd apps/staff-inbox-mobile
EXPO_PUBLIC_VISAWADI_API_URL=http://127.0.0.1:4040 pnpm exec expo run:ios
```

For an Android emulator with the Android SDK, run `adb reverse tcp:4040 tcp:4040` and use the same API URL with `pnpm exec expo run:android`. If the development device blocks cleartext HTTP, use a locally trusted HTTPS proxy. Metro can be restarted with `pnpm start`. To verify bundling without SDKs or devices, run `pnpm exec expo export --platform ios --platform android` in the app directory. Expo Go cannot exercise remote push.

In the fixture app, sign in, search for “Fixture Traveller,” open the thread, check that unread clears, send a reply, and wait for Delivered. Sign out and confirm the inbox requires sign-in again. The fixture tests cover OTP and push independently through the mocked transports.

## Staging API configuration

Run an isolated VisaWadi API with a separate MongoDB replica set or sharded cluster. Any active staff account with the VisaWadi `admin` or `agent` role can sign in to the inbox. Inbox startup creates indexes in its own collections. When disabled, the webhook and inbox routes are absent. Keep staging email and other providers scoped to test accounts.

| Backend setting | Value |
| --- | --- |
| `STAFF_INBOX_ENABLED` | `true` in the isolated test API |
| `STAFF_INBOX_WABA_ID` | Meta test WhatsApp Business Account ID |
| `STAFF_INBOX_PHONE_NUMBER_ID` | Meta test phone number ID |
| `STAFF_INBOX_WHATSAPP_ACCESS_TOKEN` | Graph token authorized to send from the test number |
| `STAFF_INBOX_WHATSAPP_APP_SECRET` | Meta app secret used to validate the raw webhook |
| `STAFF_INBOX_WHATSAPP_VERIFY_TOKEN` | Private verification token entered in Meta webhook setup |
| `STAFF_INBOX_SESSION_DAYS` | Optional, defaults to 7, maximum 30 |
| `STAFF_INBOX_EXPO_ACCESS_TOKEN` | Server token if enhanced push security is enabled in the Expo project |

Keep provider tokens and secrets on the API. The mobile build needs only `EXPO_PUBLIC_VISAWADI_API_URL` (the trusted HTTPS API origin) and `EXPO_PUBLIC_EAS_PROJECT_ID` (the Expo project UUID). Configure OTP through the existing VisaWadi email provider.

## Private physical-device acceptance

1. After authorization, prepare the isolated HTTPS API. In Meta for Developers, use the controlled Cloud API test WABA and number, add the test recipient, set the callback to `https://<staging-host>/api/whatsapp/webhook`, verify it, and subscribe the app to the WABA's `messages` webhook field. Keep the production WhatsApp number enrolled as it is. [Meta webhook verification](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/) · [Meta WABA subscribed apps](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/subscribed_apps/)
2. Create the authorized private EAS project under your Expo organization. Set its UUID as `EXPO_PUBLIC_EAS_PROJECT_ID` when you run EAS from `apps/staff-inbox-mobile`. Set both mobile environment values in the EAS build environment for each pilot profile. Configure iOS signing and APNs, and Android signing and Firebase Cloud Messaging v1 credentials for the package in `app.config.js`. Set `GOOGLE_SERVICES_JSON` as an EAS file variable for the Android Firebase config. Use `eas credentials` to configure push credentials for both platforms. [Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/)
3. For iPhone, run `eas build --platform ios --profile pilot-ios`. Once authorized to upload, use `eas submit --platform ios` and select that build. In App Store Connect, invite the operator by email to a TestFlight group. If he is already an eligible App Store Connect user, use an internal group. Otherwise, use an external email-only group and submit for Beta App Review. Leave the public invite link off. [Apple TestFlight](https://developer.apple.com/testflight/)
4. For Android, disable **Unauthenticated access to internal builds** in the Expo project settings. Run `eas build --platform android --profile pilot-android`. Share the signed APK privately with the operator or use the authenticated EAS installation link. [Expo internal distribution](https://docs.expo.dev/build/internal-distribution/)
5. On each physical phone, sign in with the authorized VisaWadi staff account and enable notifications. Background the app. Send an inbound WhatsApp text from the controlled recipient and verify one inbox message and generic push copy. Tap the notification and verify it opens the authenticated thread. Reply from the phone while the 24-hour window is open, check receipt on the controlled WhatsApp device, and observe Delivered in the app. Repeat the callback and verify the message and unread count stay deduplicated. Sign out and send another controlled inbound message to verify that device stops receiving notifications. Repeat on the other platform.

The MVP shows an attachment placeholder for inbound media. It supports replies within the service window. After an ambiguous provider timeout, it surfaces the unknown outcome and waits for delivery callbacks without sending again on its own.
