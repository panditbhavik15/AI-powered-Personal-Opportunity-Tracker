# Known Issues

Each item below was checked against the code. Items marked **Reproduced** were also observed on a running production server (`npm run build`, then `npm run start`) with a local PostgreSQL 16 database. Items marked **Code review** were confirmed by reading the source only.

## Summary

| ID | Area | Severity | Verification | Summary |
| --- | --- | --- | --- | --- |
| KI-1 | Dashboard, list | High | Fixed | Pages error whenever any opportunity has a deadline. |
| KI-2 | Detail page | High | Fixed | Detail page errors for records that have a deadline. |
| KI-3 | Security | High | Code review | No authentication or authorization. |
| KI-4 | Routing | Medium | Reproduced | A missing opportunity ID returns HTTP 200. |
| KI-5 | Database | Medium | Code review | No committed migrations. |
| KI-6 | Security, privacy | Medium | Code review | Import puts posting text in the URL. |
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

## KI-3: No authentication or authorization

**Area:** All routes and Server Actions

**Symptom:** Anyone who can reach the server can view, create, edit, change the status of, and delete any opportunity.

**Evidence:** `package.json` has no authentication dependency. The repository has no `middleware.ts` or `proxy.ts`. The Server Actions in `lib/actions/opportunity.ts` do not check a session.

**Impact:** Any deployment reachable by others exposes all stored data, including `notes` and `sourceText`.

**Mitigation today:** Run the app only on a trusted, private network or behind an access-control layer you manage outside this repository.

## KI-4: Missing opportunity IDs return HTTP 200

**Area:** `/opportunities/[id]` (the edit route, `/opportunities/[id]/edit`, was not checked)

**Symptom:** Requesting an ID that does not exist renders the not-found UI, but the HTTP status is 200.

**Evidence:** `GET /opportunities/does-not-exist` returned HTTP 200. The response body contains the Next.js digest `NEXT_HTTP_ERROR_FALLBACK;404` and the "not found" text.

**Impact:** Search engines, uptime monitors, and log-based alerts see a successful response for a missing record.

## KI-5: No committed migrations

**Area:** Database setup

**Symptom:** `prisma/` contains only `schema.prisma`. There is no `prisma/migrations/` directory.

**Impact:** A fresh database has no migration history. `CONTRIBUTING.md` and the README tell contributors to run `npx prisma migrate dev`, which creates the first migration locally. A database created with `prisma db push` reports "not managed by Prisma Migrate" in `npx prisma migrate status`.

## KI-6: Import puts posting text in the URL

**Area:** `/opportunities/import`

**Symptom:** The import form submits with `method="GET"` to `/opportunities/new`, so `sourceUrl` and `sourceText` become query-string parameters.

**Evidence:** `app/opportunities/import/page.tsx`, line 36 sets `method="GET"`. The text fields are `sourceUrl` and `sourceText`.

**Impact:**

- Long posting text can exceed URL length limits in browsers, proxies, or servers.
- Full URLs are kept in browser history and can appear in server and proxy access logs.
- Pasted text may be private, so it should not travel in a URL.

**Not verified:** the exact URL length at which submission fails, and how a given proxy logs the request.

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

**Status:** Not fixed.

## Known gaps in verification

These areas were not verified for this document:

- Docker builds and container runs.
- A production-only install (installing without devDependencies and starting the server).
- Timezone conversion across daylight-saving transitions.
- Deleting an opportunity and saving edits, end to end in a browser.
- Branch protection on `main` (not checked in GitHub settings).
