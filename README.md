# Expense Tracker (Android)

Local expense tracking with Expo, TypeScript and SQLite. Three tabs cover monthly expenses, category charts and editable monthly budgets. The app supports INR only. It has no browser target.

## Develop

Use Node.js 24 LTS and npm 11 from the repository root:

```sh
npm ci
npm run mobile
npm run api
npm test
npm run typecheck
npm run lint
```

Tests include real media validation; install `ffmpeg`/`ffprobe` on the test machine. SQLite repository tests run against Node's built-in SQLite, using the same migrations and SQL as Android. Routine API tests mock OpenAI and App Check.

`npm run mobile` starts Metro for an Android development build. This project uses native SQLite, audio and Firebase modules; Expo Go cannot run the whole app. Start the API separately on port 3000; `/health` reports whether processing is enabled. Expense CRUD and budget records live only on the phone.

## Private APK builds

From `apps/mobile`, generate Android sources with `npx expo prebuild --platform android`. With a full JDK 21 (including javac) and a compatible Android SDK configured, build an internal sideload APK:

```sh
cd apps/mobile/android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a -Pandroid.enableMinifyInReleaseBuilds=true -Pandroid.enableShrinkResourcesInReleaseBuilds=true
```

The generated template signs this internal APK with its development key. Do not publish it as a production release. Output: `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`. This command targets ARM64 Android phones; use another ABI if your phone needs it. A universal APK can be larger than the device-specific Play download target of 30 MB.

Alternatively, from `apps/mobile`, use EAS after signing into your own Expo account: `eas build --platform android --profile preview`. Production uses the AAB profile and needs release signing and Play configuration. Generated native directories and APKs are ignored by Git; regenerate them from app configuration.

## Voice and image processing

An APK built without service configuration supports offline manual entry, editing/deletion, custom categories, charts, budgets and CSV export. It explicitly shows that online processing is disconnected. It does not simulate AI results.

To enable real processing:

1. Copy `.env.example` to `.env` locally. Keep credentials off Git.
2. Configure OpenAI credentials/model IDs and Firebase Admin credentials on the API host, then set `AI_ENABLED=true`.
3. Configure a Firebase Android app for `com.vtarun.expensetracker`, register Play signing fingerprints, enable App Check/Play Integrity, and provide its local Android config through `GOOGLE_SERVICES_JSON` when building.
4. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and set `EXPO_PUBLIC_API_URL` to the deployed HTTPS API origin there when building the APK. Set `GOOGLE_SERVICES_JSON` there or in the build environment too; the root `.env` belongs to the backend and Expo does not load it from the mobile directory. Only the public URL and Firebase client configuration belong in a phone build.
5. Test an authorized development/debug token privately and a production token through Play internal testing. The server has no attestation bypass.

API routes accept multipart `file` and `context` with an `X-Firebase-AppCheck` header: `/v1/parse/voice` and `/v1/parse/image`. The server validates metadata with ffprobe, limits requests/concurrency, calls OpenAI, and returns validated candidate items. It keeps no expense database and cleans request scratch files.

The Docker build context is the repository root: `docker build -f apps/api/Dockerfile .`. Run one API instance initially because rate/admission counters are in memory. Configure the host's HTTPS proxy upload limits and request timeout to match the API. Rate counters reset on restart and are not a durable monetary cap. Billing alerts and operator controls must be configured on the actual host/provider accounts.

## Verification limits

Automated checks cover financial calculations, dates, SQLite transactions and rollover, CSV safety, API validation/authentication failures, timeouts and media metadata. They cannot establish handwriting/transcription accuracy, Play Integrity readiness, device permission behavior or installation success without live credentials and a phone/test track. Do not mark those acceptance checks complete based only on mocks.

## Implementation policies

Missing or ambiguous explicit dates require correction; omitted dates use today. Receipt line totals are used, subtotal/total rows are excluded, and unresolved shared charges are flagged for review. Images above 20 items produce a warning rather than a silent import. First-month budgets begin at zero; an uninitialized skipped month inherits the most recent earlier plan without carrying actual balances. These follow the proposed defaults in the architecture and should be confirmed during product acceptance.

Temporary app capture copies expire within one hour and are removed on successful processing or explicit discard. Gallery originals stay unchanged. No backup/restore is included; uninstalling or losing the phone can lose its expense records. CSV export is for external use.
