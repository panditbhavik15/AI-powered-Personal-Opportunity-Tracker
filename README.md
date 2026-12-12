# OpportunityOS

![TypeScript](https://github.com/panditbhavik15/AI-powered-Personal-Opportunity-Tracker/actions/workflows/typescript.yml/badge.svg)
![Integration](https://github.com/panditbhavik15/AI-powered-Personal-Opportunity-Tracker/actions/workflows/cross-language.yml/badge.svg)

OpportunityOS is a Next.js (App Router), TypeScript, Tailwind CSS, and Prisma application backed by Supabase Postgres for students and fresh graduates to track internships, jobs, hackathons, and competitions.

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
- **Database & ORM**: Prisma 6 + PostgreSQL (Supabase)
- **Validation**: Zod v4
- **Testing**: Vitest

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` and set your Supabase Postgres connection string:

   ```bash
   cp .env.example .env
   ```

   Edit `.env`:

   ```env
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT_REF.supabase.co:5432/postgres"
   ```

3. **Apply Prisma migrations**

   ```bash
   npx prisma migrate dev --name init
   npx prisma migrate status
   ```

4. **Run the development server**

   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Create a production build and run TypeScript checks
- `npm run start` — Serve the production build
- `npm test` — Run the Vitest unit and regression suites in `tests/`

## Project Structure

- `.github/workflows/` — GitHub Actions CI (`typescript.yml`, `cross-language.yml`)
- `app/` — Next.js App Router pages, layouts, boundaries, and `manifest.ts`
- `components/` — Shared UI and form components
- `docs/` — Product, architecture, data model, development, known issues, and AI pipeline notes
- `lib/` — Prisma singleton (`db.ts`), deadline utilities (`deadline.ts`), Zod schemas (`validators/opportunity.ts`), and Server Actions (`actions/opportunity.ts`)
- `prisma/` — `schema.prisma`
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

> **Before you deploy:** there is no authentication or authorization yet. Anyone who can reach the server can read, change, and delete every record. See [Known Issues](docs/known-issues.md), KI-3.

## Community & Policies

- [Contributing Guide](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security and Safety Policy](SECURITY.md)
- [License (Apache-2.0)](LICENSE)
- [Privacy Policy](PRIVACY.md)
- [Terms of Service](TERMS.md)
- [Third-Party Notices](THIRD_PARTY_NOTICES.md)
- [Contributor License Agreement](CLA.md)
