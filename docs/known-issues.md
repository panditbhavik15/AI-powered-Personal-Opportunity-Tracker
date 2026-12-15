# Known Issues

Each item below was checked against the code. Items marked **Reproduced** were also observed on a running production server (`npm run build`, then `npm run start`) with a local PostgreSQL 16 database. Items marked **Code review** were confirmed by reading the source only.

## Summary

| ID | Area | Severity | Verification | Summary |
| --- | --- | --- | --- | --- |
| KI-1 | Dashboard, list | High | Fixed | Pages error whenever any opportunity has a deadline. |
| KI-2 | Detail page | High | Fixed | Detail page errors for records that have a deadline. |
| KI-3 | Security | High | Fixed | No authentication or authorization. |
| KI-4 | Routing | Medium | Fixed | A missing opportunity ID returns HTTP 200. |
| KI-5 | Database | Medium | Fixed | No committed migrations. |
| KI-6 | Security, privacy | Medium | Fixed | Import puts posting text in the URL. |
| KI-7 | Dependencies | Medium | Reproduced | `npm audit` reports 4 high-severity findings. |

## KI-1: Dashboard and list error when a deadline is set — FIXED

**Area:** `/` and `/opportunities`

**Symptom:** Both pages rendered an error page when at least one opportunity had a deadline. Opportunities without a deadline did not trigger it.

**Evidence:** Requests returned HTTP 200 with a Next.js error digest in the body. The server log showed:

```text
TypeError: Invalid option : option
    at new DateTimeFormat (<anonymous>)
```

**Cause:** `formatDeadlineInTimezone` in `lib/deadline.ts` passed `dateStyle`, `timeStyle`, and `timeZoneName` to `Intl.DateTimeFormat` in one call. Those options cannot be combined, so the constructor threw.

**Fix:** The function now formats the date and time with `dateStyle` and `timeStyle` only. When `includeZoneName` is true, it reads the short time-zone label from a second `Intl.DateTimeFormat` with `timeZoneName: "short"` and appends it. The visible format does not change: `20 Dec 2026, 11:59 pm IST`. An invalid date now returns `No deadline` instead of throwing.

**Test coverage:** `tests/deadline.test.ts` now calls `formatDeadlineInTimezone` with the default options, with `includeZoneName = false`, with an invalid time zone, and with null and invalid dates.

**Callers fixed:** `app/page.tsx` (closing-soon list and next-five list), `app/opportunities/page.tsx` (`deadlineFallback`), `app/opportunities/[id]/page.tsx` (`fallback`).

## KI-2: Detail page errors for records with a deadline — FIXED

**Area:** `/opportunities/[id]`

**Symptom:** The detail page for a record with a deadline rendered the error page. The detail page for a record without a deadline rendered normally.

**Cause:** Same as KI-1, through the `fallback` prop of `LocalizedDate`.

**Fix:** Same change in `lib/deadline.ts`. No caller changed.

## KI-3: No authentication or authorization — FIXED

**Area:** All routes and Server Actions

**Symptom:** Anyone who can reach the server can view, create, edit, change the status of, and delete any opportunity.

**Fix:** Add a `User` model and a `userId` column on `Opportunity`. Sessions are signed JWTs in an `httpOnly` cookie. `/login` and `/setup` (first-account bootstrap) are public; every other route redirects to `/login` when there is no session. Server Actions call `requireUserId()` and scope reads and writes to the signed-in user. Registration closes after the first account.

**Test coverage:** Existing tests mock `@/lib/auth`. The auth flow itself is not yet covered by automated tests.

## KI-4: Missing opportunity IDs return HTTP 200 — FIXED

**Area:** `/opportunities/[id]` and `/opportunities/[id]/edit`

**Symptom:** Requesting an ID that does not exist rendered the not-found UI, but the HTTP status was 200.

**Evidence:** `GET /opportunities/does-not-exist` returned HTTP 200. The response body contains the Next.js digest `NEXT_HTTP_ERROR_FALLBACK;404` and the "not found" text.

**Cause:** The route has a `loading.tsx`, so the response starts streaming before `notFound()` runs. Once streaming starts, Next.js cannot change the status code, so it stays 200. The same happens with `generateMetadata`: metadata is streamed after the shell.

**Fix:** Add `proxy.ts` at the project root. It runs before any route renders. For `/opportunities/<id>` and `/opportunities/<id>/edit`, it checks the database. When the record is missing, it returns a `404` response directly, before streaming starts. The page still calls `notFound()` as a fallback for client-side navigations. The check is skipped for RSC requests so the page can render its own not-found UI there.

**Test coverage:** `tests/not-found-status.test.ts` checks that `generateMetadata` calls `notFound()`, that `proxy` returns 404 for a missing record on both routes, that it passes an existing record through, and that it skips the database check for RSC and reserved segments.

**Note:** the proxy opens its own Prisma client. On a database error it lets the request through so the page can handle it.

## KI-5: No committed migrations

**Area:** Database setup

**Symptom:** `prisma/` contains only `schema.prisma`. There is no `prisma/migrations/` directory.

**Impact:** A fresh database has no migration history. `CONTRIBUTING.md` and the README tell contributors to run `npx prisma migrate dev`, which creates the first migration locally. A database created with `prisma db push` reports "not managed by Prisma Migrate" in `npx prisma migrate status`.

## KI-6: Import puts posting text in the URL — FIXED

**Area:** `/opportunities/import`

**Symptom:** The import form submitted with `method="GET"` to `/opportunities/new`, so `sourceUrl` and `sourceText` became query-string parameters.

**Evidence:** `app/opportunities/import/page.tsx` set `method="GET"`. The text fields were `sourceUrl` and `sourceText`.

**Impact:**

- Long posting text can exceed URL length limits in browsers, proxies, or servers.
- Full URLs are kept in browser history and can appear in server and proxy access logs.
- Pasted text may be private, so it should not travel in a URL.

**Fix:** Replace the GET form with a POST Server Action, `startImportAction` in `lib/actions/import.ts`. It validates the URL and the text length, then returns the values in the action state. The review form renders in place with those values pre-filled. The posted text never enters the URL. `/opportunities/new` still accepts a `sourceUrl` query parameter for shareable links, but no longer reads `sourceText`.

**Test coverage:** `tests/import-handoff.test.ts` checks valid and invalid input, the empty case, the length limit, and that the import page and form do not use `method="GET"`.

## KI-7: npm audit reports 4 high-severity findings

**Area:** Dependencies

**Evidence:** `npm audit` reports 4 high-severity findings, 0 critical, 0 moderate, and 0 low. The findings are:

| Package | Range | Relationship |
| --- | --- | --- |
| `prisma` | 6.13.0-dev.1 – 7.10.0 | Direct devDependency |
| `@prisma/config` | ≥ 6.13.0-dev.1 | Transitive, via `prisma` |
| `deepmerge-ts` | < 8.0.0 | Transitive, via `prisma` |
| `effect` | ≤ 3.22.0 | Transitive, via `prisma` |

The audit suggests upgrading `prisma` to a major version. That change is breaking and has not been tested here.

**Status:** Fixed on 15 Dec 2026. Upgraded to `prisma` and `@prisma/client` 7.10.1. The datasource URL moved to `prisma.config.ts`, the client is generated to `lib/generated/prisma` (gitignored) with the `prisma-client` generator, and `lib/prisma-adapter.ts` uses `@prisma/adapter-mariadb` for the MySQL connection. `scripts/seed.ts` and `scripts/check-seed.ts` replace the `.mjs` scripts and run with `tsx`. `npm audit` reports no high findings after the upgrade.

## Known gaps in verification

These areas were not verified for this document:

- Docker builds and container runs.
- A production-only install (installing without devDependencies and starting the server).
- Timezone conversion across daylight-saving transitions.
- Deleting an opportunity and saving edits, end to end in a browser.
- Branch protection on `main` (not checked in GitHub settings).
- The 404 status for a missing record was checked with a production build in a separate probe (see the previous change). The unit tests cover the proxy and `generateMetadata` logic. The edit route was not exercised on a running server.
