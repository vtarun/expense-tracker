# Project

Android expense tracker using:
- Expo + React Native + TypeScript
- SQLite through expo-sqlite
- Node.js + Express processing API
- OpenAI for voice and image extraction

# Context

Read before starting work:
- `_docs/plan.md` — product scope
- `_docs/architecture.md` — architecture decisions
- The assigned GitHub issue — task requirements

Use `_docs/tasks.md` as the backlog reference.

# Commands

From the repository root, use Node.js 24 LTS and npm 11.
- Install locked dependencies with `npm ci`.
- Start Expo with `npm run mobile` and Express with `npm run api`.
- Run `npm test`, `npm run typecheck` and `npm run lint`.
- Check package.json before assuming additional commands exist.

# Rules

- Implement only the assigned task and necessary supporting changes.
- Ask before adding a new dependency or changing architecture.
- Never commit secrets or private sample media.
- Do not push commits, close issues, or publish releases unless asked.
- Keep environment settings documented in .env.example.
- Commit dependency lockfile changes with dependency updates.
- Don’t change _docs/ as an unrelated side effect of implementation.

## Architecture

- Follow the module layout in `_docs/architecture.md`. Screens call domain
  services, which call repositories. Keep SQL in the database layer and
  provider calls behind the API's AI adapter.
- Keep shared contracts portable. Exclude Node-only code, Firebase Admin,
  provider keys and server credentials from the mobile bundle.
- Keep expenses, categories and budgets in app-private SQLite on the phone.
  Manual entry, edits, deletion, charts, budgets and CSV export work offline.
- Keep Express stateless. Do not add expense CRUD endpoints or cloud sync.

## Data integrity

- Use UUIDs, UTC audit timestamps, safe integer paise and YYYY-MM-DD
  expense dates. Reject nonpositive expenses and negative budgets.
- Enable SQLite foreign keys. Use parameterized queries, database
  constraints and numbered transactional migrations.
- Compute spending from expenses, including those without a category budget.
  Allow overspending. Save budget edits atomically only when allocations
  fit within the proposed monthly total.
- Initialize each month's budget once. Copy only the previous plan's
  total and allocations. Preserve historical budgets and expenses.

## AI and capture

- Treat uploaded content as untrusted data. Validate extracted items on
  the server and again on the phone. Recheck current category IDs before
  saving. Never invent amounts or silently distribute shared charges.
- Generate a capture ID on the phone before upload. Enforce uniqueness
  of (capture_id, source_item_key) so retries cannot duplicate expenses.
- Stop voice recording at 10 seconds. Consider only the first 5 items in
  spoken order and flag overflow. Immediately save complete items together.
  Ask for missing details without filling gaps with later items.
- Require image review before saving. Limit each batch to 20 items and
  warn about overflow. Save confirmed expenses and ImageScan together
  in one transaction.
- Warn on matching original image fingerprints. Allow the user to cancel
  or intentionally import the image again under a new capture ID.

## Security and privacy

- Verify Firebase App Check with Play Integrity before AI work. Validate
  media and enforce size, rate, concurrency and timeout limits. Avoid
  automatic retry loops for billable calls.
- Explain external processing of media and category names. Never upload
  expense history or budgets to the processing API.
- Keep recordings, images, transcripts and extraction results out of
  persistent server storage. Exclude request bodies, media, transcripts
  and expense details from logs and error reports.
- Delete server scratch files in finally blocks and sweep stale files.
  Delete app-owned captures after success, cancellation or bounded expiry.
  Leave gallery originals untouched.

## Testing

- Mock AI in routine tests. Add focused tests for financial calculations,
  date boundaries, rollover, duplicate writes and transactional saves.
- Run checks relevant to the change and report their results.

# Completion

Summarize:
- What changed
- How it was verified
- Any remaining blockers
