# OpportunityOS

![TypeScript](https://github.com/panditbhavik15/AI-powered-Personal-Opportunity-Tracker/actions/workflows/typescript.yml/badge.svg)
![Integration](https://github.com/panditbhavik15/AI-powered-Personal-Opportunity-Tracker/actions/workflows/cross-language.yml/badge.svg)

OpportunityOS is a Next.js (App Router), TypeScript, Tailwind CSS, and Prisma application backed by MySQL. It helps students and fresh graduates discover, evaluate, prepare for, and track internships, scholarships, hackathons, research opportunities, fellowships, jobs, and career programs.

## Current Features

### Opportunity Intelligence (Phase 2)

- **AI Resume Intelligence (`/resume`)**: Upload a text-based PDF resume (up to 5 MB). The app checks the file extension, MIME type, `%PDF-` signature, and size, extracts text in memory with `unpdf`, and uses the configured OpenAI-compatible model to produce a strict-schema profile draft (skills, education, experience, projects, certifications, links, and more). The draft opens in the profile editor for review and manual changes before saving.
  - The raw PDF and extracted resume text are never written to the database or disk.
  - Resume parsing needs `AI_EXTRACTION_ENABLED=true` and a model key (`AI_PROVIDER_API_KEY` or `GEMINI_API_KEY`) plus `AI_MODEL`. When AI is off, uploads return a clear message and manual profile editing still works.
  - Invalid, empty, oversized, scanned, encrypted, and unparseable PDFs return specific error messages. Model answers are validated with Zod and retried once on invalid JSON or schema errors.
  - Uploads are rate-limited per user.
- **Smart Eligibility Checker** (opportunity detail page): Extracts requirement conditions from the saved eligibility text (graduation year, degree, field of study, CGPA, experience, final-year status, open-to-all statements) and compares them with the saved profile. Each condition shows `Met`, `Not met`, or `Needs verification`, a plain-language explanation, the exact source sentence as evidence, and any missing profile fields. Missing profile data or ambiguous constraints never count as eligible.
- **Skill Gap Analyzer** (opportunity detail page): Compares required skills (explicit `requiredSkills` plus skills inferred from the listing text with high/medium/low importance) with the profile's skills, including common aliases such as `React.js` → React and `ML` → Machine Learning. It shows missing skills, matched skills, a learning roadmap with estimated hours, and a deadline-aware preparation checklist. Missing low-priority skills are deferred when the deadline is close; items are added as preparation tasks with one click.
- **Explainable Recommendation Engine (`/recommendations`)**: Ranks opportunities with a fixed, transparent rule-based score. The weighted components are eligibility (30), skills (25), career goals (10), interests (10), deadline urgency (10), and source confidence (15). Components with missing data are marked unknown and left out of the denominator instead of being guessed. Each match shows the score, the points earned out of points available, a per-component breakdown, reasons, and missing qualifications. No AI-generated percentages are used.
- **Application Command Center (`/applications`)**: Full lifecycle from Saved → Preparing → Ready to apply → Applied → Assessment → Interview → Selected / Rejected. Includes inline stage updates, application notes, deadline tracking, interview dates, outcome notes, per-opportunity preparation tasks and checklists, search and stage/category/deadline filters, and analytics (pipeline counts, upcoming/overdue deadlines, interview counts, task completion, and response/selection rates). The detail page also shows the application panel and task list.
- **Extended Profile (`/profile`)**: Degree, college, graduation year, optional CGPA, skills, interests, career goals, preferred location, preferred opportunity categories, resume and portfolio links, plus pipe-separated education, experience, projects, and certifications entries. Everything can be edited manually.
- **Dashboard (`/`)**: Preserves the existing status counts and deadline views and adds top matches, upcoming deadlines, eligibility summaries, aggregated skill gaps, application pipeline, weekly progress, and recommended next actions.
- **AI Fit Summary** (opportunity detail page): An optional, cached "Why This Fits You" paragraph written by the configured model from your saved profile, saved listing fields, and deterministic fit reasons. It is keyed by a SHA-256 cache key over the profile, listing fields, and prompt version, so editing the profile or listing invalidates it automatically. It never replaces the deterministic fit score or eligibility check, never claims eligibility or selection, and does not mention numeric scores or probabilities. Generation is explicit (button click), requires the AI flag and key, and is rate-limited per user.
- **Batch Import (`/opportunities/import/batch`)**: Paste up to five links. The server processes them sequentially through the same safe fetch, extraction, and review pipeline, then shows a review queue. Invalid links, duplicates within the batch or already tracked, fetch/extraction failures, and rate-limited links are marked individually and keep the rest of the queue usable. Each ready or manual item opens in the existing create form and nothing is saved until you submit it. Each link counts toward the AI import rate limit.
- **Optional Deadline Reminder Emails**: A protected cron endpoint at `GET`/`POST /api/reminders/deadlines` emails users about opportunities in `SAVED`, `PREPARING`, or `READY_TO_APPLY` stages whose deadline falls within `REMINDER_WINDOW_HOURS` (default 48, max 168). Delivery uses the Resend HTTP API and deduplicates per deadline with `reminderSentForDeadline`, so moving a deadline can trigger a new reminder. The endpoint returns `503` and does nothing unless `CRON_SECRET`, `RESEND_API_KEY`, and `REMINDER_FROM_EMAIL` are set, and requires `Authorization: Bearer <CRON_SECRET>`. Logs contain opportunity IDs and outcomes only.
- **Provider-Native Structured Output**: Set `AI_STRUCTURED_OUTPUT=true` to request `response_format: { type: "json_schema" }` built from the Zod schemas (`z.toJSONSchema`) for import extraction, resume parsing, and fit summaries. The default remains JSON object mode for providers that do not support JSON Schema. Zod validation and the one-retry rule are unchanged.

### Existing Features

- **Opportunities List (`/opportunities`)**: Desktop table/card view toggle, mobile card layout, URL search-parameter filters (`category`, `status`), deadline ascending sort (nulls last), and `Closing soon` / `Expired` badges.
- **Detail & Edit (`/opportunities/[id]`, `/opportunities/[id]/edit`)**: Two-column desktop detail view, locale-aware deadline formatting with explicit timezone display, inline status updates via Server Actions, inline two-step delete confirmation, and shared Zod-validated create/edit forms. The form also accepts optional required skills.
- **Import (`/opportunities/import`)**: POST Server Action validation for a pasted URL or text, with manual review before saving. When AI extraction is enabled (`AI_EXTRACTION_ENABLED=true` plus a key and `AI_MODEL`), the saved page text can pre-fill the review form. Nothing is saved without confirmation. Batch import for up to five links is available at `/opportunities/import/batch`.
- **Authentication**: Email and password. The first visit to `/login` redirects to `/setup` to create the first (and only, self-registered) account. Every other route requires a session. Each user sees only their own opportunities, profile, tasks, and application data.
- **Accessibility & PWA**: Visible `focus-visible` outlines, semantic headings, system-preference dark mode, route `loading.tsx` / `error.tsx` / `not-found.tsx` boundaries, and a standalone Web App Manifest (`/manifest.webmanifest`).

## AI and Privacy Notes

- AI is used only for resume profile extraction, import extraction (single and batch), and the optional cached fit summary. Eligibility, skill gaps, recommendations, fit scores, and application analytics are deterministic rule-based engines.
- Eligibility requirements are extracted with deterministic patterns from the saved eligibility text. Always read the original posting; a `Needs verification` item means the app could not prove the condition.
- Recommendation scores and fit scores are relative to the data saved in the app and fixed rules. They are not probabilities of selection. AI summaries do not include numeric scores or probabilities and never override eligibility.
- Deadline reminder emails are optional and off until a Resend key and sender address are configured. They send only the saved listing title, organization, deadline, and app link to the account email.

## Tech Stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS v4 (`tailwind.config.ts` theme tokens)
- **Database & ORM**: Prisma 7 + MySQL
- **Validation**: Zod v4
- **Resume parsing**: `unpdf` (server-side PDF text extraction in memory)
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

   AI features are off by default. To enable AI resume parsing, AI import extraction, and AI fit summaries, set `AI_EXTRACTION_ENABLED=true`, one of `AI_PROVIDER_API_KEY` or `GEMINI_API_KEY`, and `AI_MODEL`. Optionally set `AI_STRUCTURED_OUTPUT=true` for provider-native JSON Schema output. Keep keys server-side; they are never exposed to the browser.

   Deadline reminder emails are also optional. Set `CRON_SECRET`, `RESEND_API_KEY`, `REMINDER_FROM_EMAIL`, and `APP_BASE_URL` (plus an optional `REMINDER_WINDOW_HOURS`, default 48) and schedule a `GET` or `POST` request to `/api/reminders/deadlines` with `Authorization: Bearer <CRON_SECRET>`. Without these values the endpoint returns `503` and no email is sent.

4. **Apply migrations**

   ```bash
   npx prisma migrate deploy
   ```

   Existing databases need the Phase 2 migrations (`20261226090000_phase2_opportunity_intelligence` and `20261227100000_add_opportunity_categories`), which add application stages, tasks, extended profile fields, and scholarship/research/fellowship/career program categories, and backfill application stages from the legacy status. They also need `20261227120000_phase6_ai_polish`, which adds cached AI fit summary fields, reminder dedupe fields, and the `(deadline, applicationStage)` index.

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
- `app/` — Next.js App Router pages, layouts, boundaries, and `manifest.ts` (including `/resume`, `/applications`, and `/recommendations`)
- `components/` — Shared UI and form components (eligibility, recommendation, skill gap, application, task, resume upload, batch import, fit summary, and dashboard insight panels)
- `docs/` — Product, architecture, data model, development, known issues, and AI pipeline notes
- `lib/` — Prisma singleton (`db.ts`), deadline utilities (`deadline.ts`), deterministic engines (`eligibility.ts`, `skill-gap.ts`, `recommendation.ts`, `applications.ts`, `skills.ts`, `profile.ts`), resume helpers (`resume/`), reminder delivery (`reminders/`), AI adapters (`ai/`), Zod schemas (`validators/`), and Server Actions (`actions/`)
- `app/api/reminders/deadlines/route.ts` — Protected optional deadline reminder cron endpoint
- `prisma/` — `schema.prisma` and the committed migrations
- `scripts/` — Seed script, pre-auth schema, and the upgrade-path test
- `public/icons/` — PWA 192×192 and 512×512 PNG icons
- `tests/` — Vitest unit and regression tests

## Documentation

- [Product Overview](docs/product-overview.md) — users, categories, statuses, pages, and deadline behavior
- [Architecture](docs/architecture.md) — stack, rendering model, data flow for writes, and error handling
- [Data Model](docs/data-model.md) — the `Opportunity` table, validation rules, and timezone handling
- [Development](docs/development.md) — setup, database options, scripts, tests, and CI
- [AI Pipeline](docs/ai-pipeline.md) — AI extraction design and privacy notes
- [Known Issues](docs/known-issues.md) — verified defects and open items
- [Git Strategy & Branch Protection](docs/git-strategy.md)
- [Build Roadmap](docs/BUILD-ROADMAP.md) — full phased plan from hardening to AI extraction and fit score
- [Build Prompt](docs/BUILD-PROMPT.md) — ready-to-use prompts for an AI coding agent, one per phase

> **Before you deploy:** set a strong `AUTH_SECRET`, change the MySQL password, and keep AI keys server-side. The demo seed data and the `root`/`root` credentials are for local use only. See [Known Issues](docs/known-issues.md) for the open items.

## Community & Policies

- [Contributing Guide](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security and Safety Policy](SECURITY.md)
- [License (Apache-2.0)](LICENSE)
- [Privacy Policy](PRIVACY.md)
- [Terms of Service](TERMS.md)
- [Third-Party Notices](THIRD_PARTY_NOTICES.md)
- [Contributor License Agreement](CLA.md)
