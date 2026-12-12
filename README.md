# OpportunityOS

![TypeScript](https://github.com/panditbhavik15/AI-powered-Personal/actions/workflows/typescript.yml/badge.svg)
![Integration](https://github.com/panditbhavik15/AI-powered-Personal/actions/workflows/cross-language.yml/badge.svg)

OpportunityOS is a Next.js (App Router), TypeScript, Tailwind CSS, and Prisma application backed by Supabase Postgres for students and fresh graduates to track internships, jobs, hackathons, and competitions.

## Current Features

- **Dashboard (`/`)**: Status counts, opportunities closing within 7 days, next 5 upcoming deadlines, and quick actions to add or import opportunities.
- **Opportunities List (`/opportunities`)**: Desktop table/card view toggle, mobile card layout, URL search-parameter filters (`category`, `status`), deadline ascending sort (nulls last), and `Closing soon` / `Expired` badges.
- **Detail & Edit (`/opportunities/[id]`, `/opportunities/[id]/edit`)**: Two-column desktop detail view, locale-aware deadline formatting with explicit timezone display, inline status updates via Server Actions, inline two-step delete confirmation, and shared Zod-validated create/edit forms.
- **Import Handoff (`/opportunities/import`)**: Pre-fills `sourceUrl` and `sourceText` into the review/create form at `/opportunities/new`.
- **Accessibility & PWA**: Visible `focus-visible` outlines, semantic headings, system-preference dark mode, route `loading.tsx` / `error.tsx` / `not-found.tsx` boundaries, and a standalone Web App Manifest (`/manifest.webmanifest`).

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
- `npm test` — Run the Vitest unit and regression suites in `tests/` (six files, 25 tests)

## Project Structure

- `.github/workflows/` — GitHub Actions CI (`typescript.yml`, `cross-language.yml`)
- `app/` — Next.js App Router pages, layouts, boundaries, and `manifest.ts`
- `components/` — Shared UI and form components
- `docs/` — [Git Strategy & Branch Protection](docs/git-strategy.md)
- `lib/` — Prisma singleton (`db.ts`), deadline utilities (`deadline.ts`), Zod schemas (`validators/opportunity.ts`), and Server Actions (`actions/opportunity.ts`)
- `prisma/` — `schema.prisma`
- `public/icons/` — PWA 192×192 and 512×512 PNG icons
- `tests/` — Vitest unit and regression tests

## Documentation

- [Product Overview](docs/product-overview.md) — users, categories, statuses, pages, and deadline behavior
- [Architecture](docs/architecture.md) — stack, rendering model, data flow for writes, and error handling
- [Data Model](docs/data-model.md) — the `Opportunity` table, validation rules, and timezone handling
- [Development](docs/development.md) — setup, database options, scripts, tests, and CI
- [Known Issues](docs/known-issues.md) — verified defects, including dashboard and detail-page errors and the lack of authentication
- [Git Strategy & Branch Protection](docs/git-strategy.md)

> **Before using this build:** the dashboard, list, and detail pages fail for any record with a deadline. See [Known Issues](docs/known-issues.md), KI-1 and KI-2.

## Community & Policies

- [Contributing Guide](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security and Safety Policy](SECURITY.md)
- [License (Apache-2.0)](LICENSE)
