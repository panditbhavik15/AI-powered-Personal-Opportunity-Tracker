# Architecture

OpportunityOS is a single Next.js (App Router) application. Pages and server actions run on the server, query MySQL through Prisma, and send only the UI state that client components need.

## Stack

| Layer | Technology | Version in `package.json` |
| --- | --- | --- |
| Framework | Next.js (App Router) | `next` ^16.5.1 |
| UI | React | `react` ^19.3.1 |
| Language | TypeScript | `typescript` ^7.0.2 |
| Styling | Tailwind CSS v4 | `tailwindcss` ^4.3.5 |
| Database | MySQL | — |
| ORM | Prisma | `@prisma/client` ^7.10.1 |
| Validation | Zod | `zod` ^4.6.7 |
| Tests | Vitest | `vitest` ^5.1.2 |

## Directory layout

```
app/                       Routes, layouts, loading/error/not-found boundaries
  page.tsx                 Dashboard (/)
  opportunities/
    page.tsx               List (/opportunities)
    new/page.tsx           Create form
    import/page.tsx        Import handoff
    [id]/page.tsx          Detail
    [id]/edit/page.tsx     Edit form
  manifest.ts              Web App Manifest
components/                UI components (server and client)
lib/
  db.ts                    Prisma client singleton
  deadline.ts              Deadline badges, day counts, timezone helpers
  validators/opportunity.ts  Zod schemas, form-input extraction, labels
  actions/opportunity.ts   Server Actions (create, update, status, delete)
prisma/schema.prisma       Data model
tests/                     Vitest suites (see development.md)
```

## Rendering model

- **Server Components by default.** Dashboard, list, detail, and edit pages query the database directly with `db` from `lib/db.ts`. They are marked `export const dynamic = "force-dynamic"`, so data is read per request.
- **Client Components only where needed:**
  - `opportunities-view.tsx`: table/card toggle on the list.
  - `localized-date.tsx`: re-formats dates in the browser after hydration.
  - `status-select.tsx`, `delete-opportunity-button.tsx`: call Server Actions.
  - `opportunity-form.tsx`, `opportunity-filters.tsx`, `mobile-menu.tsx`, `submit-button.tsx`: interactive form and navigation controls.
- **Pages without a database.** If `DATABASE_URL` is not set, the dashboard and list render with `DbSetupBanner` and no data. Actions return an error message instead of writing.

## Data flow for writes

1. A form posts `FormData` to a Server Action in `lib/actions/opportunity.ts`.
2. `extractOpportunityFormInput` turns the form fields into a plain object. It converts the wall-clock deadline to UTC using the selected timezone and splits `requiredDocuments` on commas or newlines.
3. `opportunitySchema.safeParse` validates the object (see [Data Model](data-model.md) for rules).
4. On validation failure, the action returns `fieldErrors` and the submitted values, so the form keeps the user's input.
5. On success, the action writes through Prisma, calls `revalidatePath`, and redirects.
6. A Prisma `P2002` error (unique `sourceUrl`) maps to a field-level message. Any other database error maps to a generic message.

Status changes and deletes follow the same pattern, but they validate only the ID and the status value. Deletes call `redirect("/opportunities")` after success.

## Error handling

- Route-level boundaries: `app/error.tsx`, `app/opportunities/error.tsx`, `app/opportunities/[id]/error.tsx`.
- Not-found pages: `app/not-found.tsx` and `app/opportunities/[id]/not-found.tsx`.
- Loading states: `loading.tsx` files for the root, the list, and the detail route.
- The dashboard logs database failures with `console.error` and throws a generic error to the boundary.

Known rendering defects that bypass these boundaries are listed in [Known Issues](known-issues.md).

## Security-relevant behavior

- External links are rendered only for `http:` and `https:` URLs, with `rel="noopener noreferrer"`. Other schemes are shown as plain text.
- All Server Action inputs are validated with Zod before reaching Prisma.
- Prisma parameterizes queries. The application does not build raw SQL.
- Every route and Server Action except `/login`, `/setup`, `/privacy`, `/terms`, static assets, and the self-authenticating cron endpoint `/api/reminders/deadlines` requires a signed-in session. Data reads and writes are scoped to the signed-in user. The cron endpoint requires `Authorization: Bearer <CRON_SECRET>` and returns `503` until it is configured.
- The page fetcher resolves DNS, blocks private/loopback/link-local/reserved addresses, and pins the connection to the checked address. See [AI Pipeline](ai-pipeline.md).
- AI calls are server-only and use server-side keys; optional fit summaries and deadline reminders are off unless configured.

## Build and deployment

- `npm run build` runs `next build`, which compiles, type-checks, and prerenders the static routes. The dashboard and opportunity routes are server-rendered on demand.
- `npm run start` serves the production build.
- CI runs on pull requests and pushes to `main` (see [Development](development.md)).
- Container and production-only install paths are not documented or verified in this repository.
