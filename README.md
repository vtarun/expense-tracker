# Expense Tracker

Use Node.js 24 LTS and npm 11. Run commands from the repository root.
The empty workspace needs no API keys, environment variables or database.

1. Run `npm ci` to install all workspaces from the lockfile.
2. Run `npm run api` to start Express on port 3000. The empty API returns
   HTTP 404 for every path.
3. In a second terminal, run `npm run mobile` to start Expo Metro.
   Press `a` with a compatible Android runtime connected to open the app.
   The initial screen displays “Expense Tracker”.

## Checks

- `npm test` runs the API smoke test without a running server.
- `npm run typecheck` checks the mobile app, API and shared contracts.
- `npm run lint` checks TypeScript source across all workspaces.

The mobile entry point is `apps/mobile/index.tsx`. The API separates
the Express app from its listener in `apps/api/src`. Portable API types
and schemas will live in `packages/contracts/src`.
