# OpportunityOS

![TypeScript](https://github.com/panditbhavik15/AI-powered-Personal-Opportunity-Tracker/actions/workflows/typescript.yml/badge.svg)
![Integration](https://github.com/panditbhavik15/AI-powered-Personal-Opportunity-Tracker/actions/workflows/cross-language.yml/badge.svg)

OpportunityOS is a Next.js (App Router), TypeScript, Tailwind CSS, and Prisma application backed by MySQL for students and fresh graduates to track internships, jobs, hackathons, and competitions.

## Current Features

- **Dashboard (`/`)**: Status counts, opportunities closing within 7 days, next 5 upcoming deadlines, and quick actions to add or import opportunities.
- **Opportunities List (`/opportunities`)**: Desktop table/card view toggle, mobile card layout, URL search-parameter filters (`category`, `status`), deadline ascending sort (nulls last), and `Closing soon` / `Expired` badges.
- **Detail & Edit (`/opportunities/[id]`, `/opportunities/[id]/edit`)**: Two-column desktop detail view, locale-aware deadline formatting with explicit timezone display, inline status updates via Server Actions, inline two-step delete confirmation, and shared Zod-validated create/edit forms.
- **Import Handoff (`/opportunities/import`)**: A POST Server Action validates a pasted URL or text and renders the review form in place, with the fields pre-filled. The pasted text never enters the URL.
- **Authentication**: Email and password. The first visit to `/login` redirects to `/setup` to create the first (and only, self-registered) account. Every other route requires a session. Each user sees only their own opportunities.
- **Accessibility & PWA**: Visible `focus-visible` outlines, semantic headings, system-preference dark mode, route `loading.tsx` / `error.tsx` / `not-found.tsx` boundaries, and a standalone Web App Manifest (`/manifest.webmanifest`).

## AI Extraction Roadmap

The repository description promises "paste a link, get structured deadlines, eligibility, and fit scores". Today only the import handoff exists: a pasted link and text go to the review form, and you fill the fields by hand.

Planned steps, in order:

1. **Fetch (`app/opportunities/import`)**: turn the GET handoff into a POST Server Action, so posting text does not travel in the URL (see KI-6). Reject non-HTTP(S) URLs with the existing `isSafeHttpUrl` check.
2. **Extract**: send the page text to an LLM with a strict JSON schema (title, organization, category, deadline, deadlineTimezone, eligibility, requiredDocuments, stipendOrPrize, location, isRemote). Parse the answer with Zod, the same validators the manual form uses.
3. **Review, never auto-save**: show the extracted fields in the existing form with a confidence marker per field. The user confirms before a row is written. A page that cannot be parsed returns a clear message, not a guessed record.
4. **Fit score**: score the opportunity against an optional user profile (skills, graduation year, location, interests). Show the reasons, not only a number, and keep it out of any decision that hides deadlines.
5. **Failure handling**: timeouts, rate limits, and non-HTML pages must fall back to the manual form. Extraction must never block the manual path.

The design notes live in [docs/ai-pipeline.md](docs/ai-pipeline.md). No LLM code is wired up yet.

## Tech Stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS v4 (`tailwind.config.ts` theme tokens)
- **Database & ORM**: Prisma 7 + MySQL
- **Validation**: Zod v4
- **Testing**: Vitest

## Getting Started

### Prerequisites

- Node.js 20 (the version in `.nvmrc` and in CI). Run `nvm use` to switch.
- npm.
- Docker Desktop, or any MySQL 8.4 server of your own.

### Quick start

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Start MySQL**

   ```bash
   docker compose up -d
   ```

   This starts MySQL 8.4 on `127.0.0.1:3306` with the database `opportunityos`, the user `root` and the password `root`. Stop it with `docker compose down`.

3. **Configure environment variables**

   ```bash
   cp .env.example .env
   ```

   The default values match the Docker database. Set `AUTH_SECRET` to a long random string:

   ```bash
   openssl rand -base64 32
   ```

4. **Apply migrations**

   ```bash
   npx prisma migrate deploy
   ```

5. **Seed demo data (optional)**

   ```bash
   npm run db:seed
   ```

   This creates three sample opportunities for the account `demo@opportunityos.local` with the password `demo1234`. Skip this step if you want to create your own account at `/setup`. Registration closes after the first account exists.

6. **Run the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) and sign in. To use another MySQL server, change `DATABASE_URL` in `.env`.

### Run the whole app in Docker

`docker compose up -d` starts only MySQL. To build and run the app and MySQL together:

1. Set `AUTH_SECRET` in `.env` (see step 3 above).
2. Start the stack:

   ```bash
   docker compose --profile full up -d --build
   ```

   The app container checks `DATABASE_URL` and `AUTH_SECRET`, runs `prisma migrate deploy` on start, then serves the app on [http://localhost:3000](http://localhost:3000).
3. Optional: seed the demo data in the app container:

   ```bash
   npm run docker:seed
   ```

Stop it with `docker compose --profile full down` (or `npm run docker:down`). Add `-v` to also delete the database volume. The Dockerfile is `Dockerfile`. CI builds the image and starts the full stack in the `docker` job.

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Create a production build and run TypeScript checks
- `npm run start` — Serve the production build
- `npm test` — Run the Vitest unit and regression suites in `tests/`
- `npm run db:up` — Start the MySQL 8.4 container in the background
- `npm run db:down` — Stop the MySQL container
- `npm run docker:up` — Build and start the app and MySQL containers together
- `npm run docker:down` — Stop the app and MySQL containers
- `npm run docker:seed` — Run the seed script in a one-off app container
- `npm run db:seed` — Create the demo account and three sample opportunities
- `npm run test:upgrade` — Reproduce the manual upgrade path against a database

## Project Structure

- `.github/workflows/` — GitHub Actions CI (`typescript.yml`, `cross-language.yml`)
- `Dockerfile` and `docker-compose.yml` — App image and MySQL 8.4 for local development
- `.nvmrc` — Node.js version for local development and CI
- `app/` — Next.js App Router pages, layouts, boundaries, and `manifest.ts`
- `components/` — Shared UI and form components
- `docs/` — Product, architecture, data model, development, known issues, and AI pipeline notes
- `lib/` — Prisma singleton (`db.ts`), deadline utilities (`deadline.ts`), Zod schemas (`validators/opportunity.ts`), and Server Actions (`actions/opportunity.ts`)
- `prisma/` — `schema.prisma` and the committed migrations
- `scripts/` — Seed script, pre-auth schema, and the upgrade-path test
- `public/icons/` — PWA 192×192 and 512×512 PNG icons
- `tests/` — Vitest unit and regression tests

## Documentation

- [Product Overview](docs/product-overview.md) — users, categories, statuses, pages, and deadline behavior
- [Architecture](docs/architecture.md) — stack, rendering model, data flow for writes, and error handling
- [Data Model](docs/data-model.md) — the `Opportunity` table, validation rules, and timezone handling
- [Development](docs/development.md) — setup, database options, scripts, tests, and CI
- [AI Pipeline](docs/ai-pipeline.md) — planned link extraction and fit score, with no code wired up yet
- [Known Issues](docs/known-issues.md) — verified defects, including the lack of authentication
- [Git Strategy & Branch Protection](docs/git-strategy.md)
- [Build Roadmap](docs/BUILD-ROADMAP.md) — full phased plan from hardening to AI extraction and fit score
- [Build Prompt](docs/BUILD-PROMPT.md) — ready-to-use prompts for an AI coding agent, one per phase

> **Before you deploy:** set a strong `AUTH_SECRET` and change the MySQL password. The demo seed data and the `root`/`root` credentials are for local use only. See [Known Issues](docs/known-issues.md) for the open items.

## Community & Policies

- [Contributing Guide](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security and Safety Policy](SECURITY.md)
- [License (Apache-2.0)](LICENSE)
- [Privacy Policy](PRIVACY.md)
- [Terms of Service](TERMS.md)
- [Third-Party Notices](THIRD_PARTY_NOTICES.md)
- [Contributor License Agreement](CLA.md)
