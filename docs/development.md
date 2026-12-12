# Development

## Prerequisites

- Node.js 20 (the version used in CI). Local verification for this document used Node.js v22.23.5.
- npm (the repository has `package-lock.json`).
- A PostgreSQL database. Supabase works, and so does a local PostgreSQL server.

## Environment

Copy `.env.example` to `.env` (gitignored) and set `DATABASE_URL`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DBNAME"
```

Without `DATABASE_URL`, the app still starts. The dashboard and list show a setup banner, and writes return an error.

## Database setup

No migrations are committed (KI-5). Choose one:

```bash
# Option A: create a migration history locally (first time)
npx prisma migrate dev --name init

# Option B: sync the schema directly, without migration history
npx prisma db push
```

Generate the Prisma client after any schema change:

```bash
npx prisma generate
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Next.js development server. |
| `npm run build` | Production build. Includes TypeScript checking and page prerendering. |
| `npm run start` | Serves the production build. |
| `npm test` | Runs `vitest run` once. |

There is no `lint` script and no ESLint dependency. Type checking is done with `npx tsc --noEmit`.

## Tests

`npm test` runs eight suites with 45 tests:

| Suite | Covers |
| --- | --- |
| `tests/deadline.test.ts` | Day counts, closing-soon and expired badges, deadline formatting with and without a zone label, timezone conversion helpers. |
| `tests/import-handoff.test.ts` | POST import Server Action validation, and the no-GET-method check. |
| `tests/not-found-status.test.ts` | `generateMetadata` and proxy return a 404 for a missing record. |
| `tests/opportunity-validator.test.ts` | Zod schema rules and form-input extraction. |
| `tests/security.source-url-xss.test.ts` | Rejection of non-HTTP(S) URLs. |
| `tests/actions.failure-paths.test.ts` | Server Action error paths. |
| `tests/dashboard.error-handling.test.ts` | Dashboard error handling. |
| `tests/a11y.heading-and-labels.test.ts` | Headings and form labels. |

`tests/deadline.test.ts` calls `formatDeadlineInTimezone` with the default options, with `includeZoneName = false`, with an invalid time zone, and with null and invalid dates. This keeps the KI-1 and KI-2 regression covered.

## Continuous integration

`.github/workflows/typescript.yml` and `.github/workflows/cross-language.yml` run these steps on pushes and pull requests to `main`:

1. `npm ci`
2. `npx prisma generate`
3. `npx tsc --noEmit`
4. `npm test`
5. `npm run build`

CI does not set `DATABASE_URL`. `cross-language.yml` also defines an `integration-gate` job that echoes a success message after the TypeScript job. Branch protection is described in [Git Strategy](git-strategy.md).

## Checks before opening a pull request

Run the same steps CI runs:

```bash
npm ci
npx prisma generate
npx tsc --noEmit
npm test
npm run build
```

`CONTRIBUTING.md` also lists `npx prisma migrate status`. On a database created with `prisma db push`, that command reports that the database is not managed by Prisma Migrate.

## Local verification notes

For the defects in [Known Issues](known-issues.md), verification used a local PostgreSQL 16 database populated with `prisma db push` and the production server started with `npm run start`. Seed records covered a dated item, a dated item within seven days, a past-dated item, and an item with no deadline.

KI-1 and KI-2 were fixed in `lib/deadline.ts` and are covered by unit tests. They were not re-checked on a running server with a live database in this change.
