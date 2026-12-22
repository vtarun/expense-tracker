# Implementation and acceptance status

This report distinguishes source implementation from device or live-service acceptance. The full backlog remains in tasks.md and GitHub; no issues have been closed by this implementation pass.

## Verified locally

- Initial scaffold smoke test, shared schemas, type checking and linting.
- Exact paise conversion, date validation and month/year boundaries.
- SQLite migrations, seeded/custom categories, expense CRUD and monthly sums against real Node SQLite using the same SQL as the Android repository.
- Atomic image import, capture-key duplicate protection, rollback and intentional rescans.
- Foreign-key enforcement configured before BEGIN on each new transaction connection, with a regression test for initially disabled enforcement.
- Monthly budget validation, inheritance, historical plan preservation and no balance carryover.
- Voice first-five position retention and image twenty-item overflow normalization.
- CSV quoting, exact decimal currency and spreadsheet-formula neutralization.
- App Check rejection, bounded upload handling, provider errors, processing timeout and daily request allowance using mocked external services.
- Real ffprobe validation of audio duration and invalid images, including temporary file cleanup.
- Android JavaScript/Hermes export and API health endpoint with processing disabled.

The suite has 27 tests at this stage. Refer to the final execution report for the final count and native build outcome.

## Backlog mapping

| Task | Current status |
|---|---|
| 1 | Scaffold and passing smoke test verified |
| 2 | CI workflow added; remote run not yet performed |
| 3 | Development/preview/production profiles and Android generation added; phone installation pending |
| 4 | Device-specific baseline download measurement pending native artifact/Play access |
| 5 | Proposed edge-case defaults documented in README; product confirmation pending |
| 6 | Shared schemas implemented and tested |
| 7 | Money/calendar helpers implemented and tested |
| 8 | Transactional schema/migrations implemented and tested against SQLite |
| 9 | Default/custom category repository implemented and tested |
| 10 | Expense repository implemented and tested |
| 11 | Three tabs and direct month/year selector implemented; device verification pending |
| 12 | Offline manual entry implemented; device verification pending |
| 13 | Inline persistent custom categories implemented; device verification pending |
| 14 | Monthly expense list implemented; device verification pending |
| 15 | Expense edit/delete implemented; repository behavior tested; device UI pending |
| 16 | Configured stateless API shell and errors implemented and tested |
| 17 | Media signature/metadata/limits and cleanup implemented and tested |
| 18 | Native App Check integration/configuration prepared; Firebase credentials and device verification pending |
| 19 | Server attestation verification implemented; rejection paths tested with mocks |
| 20 | IP/global/concurrency/deadline controls implemented; allowance and timeout tests pass |
| 21 | Live model accuracy/cost evaluation blocked on OpenAI access and representative audio |
| 22 | Transcription adapter implemented; live evaluation pending |
| 23 | Structured voice extraction implemented; deterministic normalization tested; model accuracy pending |
| 24 | Protected voice endpoint implemented; live end-to-end verification pending |
| 25 | Validated multipart mobile client implemented; device/network verification pending |
| 26 | Native ten-second recorder and permission/interruption handling implemented; device verification pending |
| 27 | Immediate complete voice saves and missing-detail correction implemented; duplicate repository writes tested |
| 28 | API container recipe added; hosting account/secrets/HTTPS deployment pending |
| 29 | Voice phone milestone blocked on deployed configured API and phone access |
| 30 | Play internal-testing attestation blocked on Firebase/Play access |
| 31 | Camera/gallery acquisition implemented; phone verification pending |
| 32 | Original-byte fingerprint warning implemented; device verification pending |
| 33 | Image resize/re-encode, metadata removal and upload limits implemented; legibility check pending |
| 34 | Live handwriting/receipt model evaluation blocked on OpenAI access and representative images |
| 35 | Vision extraction adapter implemented; normalization tested; model accuracy pending |
| 36 | Protected image endpoint implemented and tested with mocked provider |
| 37 | Mandatory image review editor implemented; phone verification pending |
| 38 | Atomic batch confirmation and scan record implemented and tested |
| 39 | Image flow connected; live phone verification pending |
| 40 | App-owned media expiry/cleanup and server scratch cleanup implemented; native lifecycle check pending |
| 41 | Monthly spending queries implemented and tested |
| 42 | Category pie chart and totals implemented; phone verification pending |
| 43 | Budget persistence/allocation validation implemented and tested |
| 44 | Idempotent inheritance implemented and tested; proposed skipped-month default needs confirmation |
| 45 | Total/category budget editor with live unallocated preview implemented; phone verification pending |
| 46 | Planned/spent/remaining, unbudgeted category and overrun views implemented; phone verification pending |
| 47 | CSV generation/share implemented; generation safety tested; Android sharing check pending |
| 48 | Processing/local-loss disclosures and Android backup exclusion configured; generated manifest backup/transfer exclusions verified; device check pending |
| 49 | Repository persistence/transactions tested; full airplane-mode/restart phone checklist pending |
| 50 | Deterministic extraction tests pass; live accuracy thresholds/evaluation pending |
| 51 | Request IDs, safe error codes, runtime kill switch and bounded requests implemented; host metrics/billing alerts pending |
| 52 | Release shrink settings and ARM64 build path prepared; actual size measurement pending artifact |
| 53 | Final release walkthrough pending device/live-service checks above |

## Required owner/account setup

OpenAI API access, a Firebase Android app with App Check, a backend hosting destination, and Play internal-testing access have not been configured in this environment. No credentials have been embedded in the app or repository. An offline APK cannot establish voice/image or attestation acceptance.

Use the setup instructions in README.md and the two .env.example files. Keep actual secrets in the host/build secret settings or ignored local environment files. Do not paste keys into issue bodies or chat.
