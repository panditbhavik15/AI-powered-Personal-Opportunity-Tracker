# Development

## Prerequisites

- Node.js 20 (the version used in CI). Local verification for this document used Node.js v22.23.5.
- npm (the repository has `package-lock.json`).
- A MySQL 8.4 database. `docker compose up -d` starts one from `docker-compose.yml`; a local MySQL server or a hosted MySQL service also works.

## Environment

Copy `.env.example` to `.env` (gitignored) and set `DATABASE_URL`:

```env
DATABASE_URL="mysql://USER:PASSWORD@HOST:3306/DBNAME"
```

The default `.env.example` values match the Docker database: `mysql://root:root@127.0.0.1:3306/opportunityos`.

Without `DATABASE_URL`, the app still starts. The dashboard and list show a setup banner, and writes return an error.

## Database setup

Migrations are committed in `prisma/migrations/`. Apply them:

```bash
npx prisma migrate deploy
```

Create the demo account and three sample opportunities:

```bash
npm run db:seed
```

The seed script is `scripts/seed.ts`. It is safe to run more than once.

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
| `npm run db:up` | Starts the MySQL 8.4 container. |
| `npm run db:down` | Stops the MySQL container. |
| `npm run db:seed` | Runs `prisma db seed` (`scripts/seed.ts`). |
| `npm run docker:up` | Builds and starts the app and MySQL containers (`--profile full`). |
| `npm run docker:down` | Stops the app and MySQL containers. |
| `npm run docker:seed` | Runs the seed script in a one-off app container. |

There is no `lint` script and no ESLint dependency. Type checking is done with `npx tsc --noEmit`.

## Run with Docker

`docker compose up -d` starts only MySQL. The `app` service is behind the `full` profile so local development with `npm run dev` keeps port 3000 free.

1. Set `AUTH_SECRET` in `.env` (see [Environment](#environment)).
2. Build and start the stack:

   ```bash
   docker compose --profile full up -d --build
   ```

   The app container runs `scripts/docker-entrypoint.sh`. It checks `DATABASE_URL` and `AUTH_SECRET`, runs `npx prisma migrate deploy`, then starts the server on port 3000.
3. Optional: seed the demo data in the container:

   ```bash
   npm run docker:seed
   ```

4. Open [http://localhost:3000](http://localhost:3000).

Stop the stack with `npm run docker:down`. The `mysql-data` volume keeps the database between runs; remove it with `docker compose --profile full down -v`.

The CI workflow `typescript.yml` has a `docker` job. It validates the Compose file, builds the image, starts the full stack, checks that `/manifest.webmanifest` responds, and runs the seed script inside the app container.

## Tests

`npm test` runs these suites:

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
| `tests/login-rate-limit.test.ts` | Login lockout after five failures, per email and per IP, and the reset after a success. |
| `tests/fetch-page.test.ts`, `tests/extract-text.test.ts` | SSRF-safe fetch, DNS-pinned connector, robots.txt, timeout/size/content-type limits, clean text and truncation. |
| `tests/provider.test.ts`, `tests/extract-opportunity.test.ts`, `tests/resume.test.ts` | Provider adapter, JSON mode/native JSON Schema option, extraction/resume retries and schema validation. |
| `tests/import-ai.test.ts`, `tests/import-e2e.test.ts` | Import feature flag, review builder, duplicate handling, fallback paths, and no writes before confirmation. |
| `tests/batch-import.test.ts` | Batch link parsing, sequential processing, duplicates, failures, rate limits, and no auto-save. |
| `tests/fit-summary.test.ts`, `tests/fit-summary-action.test.ts` | Cached AI fit summary schema, cache key, retries, cache hit/miss, ownership, and AI-off handling. |
| `tests/deadline-reminders.test.ts`, `tests/deadline-reminder-route.test.ts` | Reminder selection/dedupe, Resend adapter, failure isolation, cron auth, and inactive-when-unconfigured behavior. |
| Earlier phase suites | Eligibility, skill gap, recommendations, applications, resume parsing, deadline/ICS, auth, security, accessibility, and failure paths. |

`tests/deadline.test.ts` calls `formatDeadlineInTimezone` with the default options, with `includeZoneName = false`, with an invalid time zone, and with null and invalid dates. This keeps the KI-1 and KI-2 regression covered.

## Continuous integration

`.github/workflows/typescript.yml` and `.github/workflows/cross-language.yml` run these steps on pushes and pull requests to `main`:

1. `npm ci`
2. `npx prisma generate`
3. `npx tsc --noEmit`
4. `npm test`
5. `npm run build`

Both workflows start a MySQL 8.4 service container, set `DATABASE_URL` to `mysql://root:root@127.0.0.1:3306/opportunityos`, and read the Node.js version from `.nvmrc`.

A `seed-check` job in both workflows also runs `npx prisma migrate deploy`, `npm run db:seed` twice, and `npx tsx scripts/check-seed.ts`. The check fails when the demo account, the three sample opportunities, or their deadlines are missing. This keeps the seed script and the README quick start correct.

`cross-language.yml` also defines an `integration-gate` job. It waits for the `typescript` and `seed-check` jobs, then echoes a success message. Branch protection is described in [Git Strategy](git-strategy.md).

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

For the defects in [Known Issues](known-issues.md), verification used a local database populated with `prisma db push` and the production server started with `npm run start`. Seed records covered a dated item, a dated item within seven days, a past-dated item, and an item with no deadline.

KI-1 and KI-2 were fixed in `lib/deadline.ts` and are covered by unit tests. They were not re-checked on a running server with a live database in this change.
