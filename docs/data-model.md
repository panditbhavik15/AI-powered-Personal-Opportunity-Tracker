# Data Model

The schema lives in `prisma/schema.prisma`. It defines `User`, `UserProfile`, `Opportunity`, and `ApplicationTask`, plus the enums `Category`, `RemotePreference`, `OpportunityStatus`, `ApplicationStage`, and `TaskKind`.

## `Opportunity`

| Field | Prisma type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `String` (`cuid()`) | yes | generated | Primary key. |
| `createdAt` | `DateTime` | yes | `now()` | Set on insert. |
| `updatedAt` | `DateTime` | yes | — | Maintained by Prisma on update. |
| `title` | `String` | yes | — | Trimmed; must not be empty. |
| `organization` | `String` | yes | — | Trimmed; must not be empty. |
| `category` | `Category` | yes | — | `INTERNSHIP`, `JOB`, `HACKATHON`, `COMPETITION`, `SCHOLARSHIP`, `RESEARCH`, `FELLOWSHIP`, `CAREER_PROGRAM`. |
| `sourceUrl` | `String?` | no | — | **Unique.** Must be an `http:` or `https:` URL when present. |
| `sourceText` | `String?` | no | — | Raw posting text. Shown on the detail page. |
| `deadline` | `DateTime?` | no | — | Stored in UTC. |
| `deadlineTimezone` | `String` | yes | `Asia/Kolkata` | IANA timezone name. Validated on input. |
| `location` | `String?` | no | — | Free text. |
| `isRemote` | `Boolean` | yes | `false` | |
| `stipendOrPrize` | `String?` | no | — | Free text. |
| `eligibility` | `String?` | no | — | Free text. |
| `requiredDocuments` | `String[]` | yes | `[]` | Entries are trimmed; empty entries are dropped. |
| `requiredSkills` | `String[]` | yes | `[]` | Explicit required skills used by the skill-gap analyzer. |
| `status` | `OpportunityStatus` | yes | `DISCOVERED` | Legacy status kept in sync with `applicationStage`. |
| `applicationStage` | `ApplicationStage` | yes | `SAVED` | Application lifecycle stage. |
| `applicationNotes` | `String?` | no | — | Application-specific notes. |
| `interviewDate` | `DateTime?` | no | — | Stored in UTC. |
| `outcomeNotes` | `String?` | no | — | Offer, rejection, or feedback notes. |
| `appliedAt` | `DateTime?` | no | — | Set when the stage reaches Applied. |
| `outcomeAt` | `DateTime?` | no | — | Set when the stage reaches Selected or Rejected. |
| `stageUpdatedAt` | `DateTime` | yes | `now()` | Updated on stage changes. |
| `aiFitSummary` | `String?` (`Text`) | no | — | Cached AI "Why This Fits You" summary. |
| `aiFitSummaryCacheKey` | `String?` | no | — | SHA-256 cache key over profile, listing fields, and prompt version. |
| `aiFitSummaryModel` | `String?` | no | — | Model name that generated the cached summary. |
| `aiFitSummaryGeneratedAt` | `DateTime?` | no | — | When the cached summary was generated. |
| `reminderSentAt` | `DateTime?` | no | — | Last successful deadline reminder delivery. |
| `reminderSentForDeadline` | `DateTime?` | no | — | Deadlines already reminded; a changed deadline allows a new reminder. |
| `notes` | `String?` | no | — | Free text. |

Related models: `UserProfile` stores the signed-in user's academic details, skills, interests, goals, links, resume metadata, and structured resume sections (one row per user). `ApplicationTask` stores per-opportunity preparation tasks and checklist items with optional due dates and completion timestamps.

### Indexes

- `@@index([deadline])`: supports deadline ordering and the upcoming-deadline query on the dashboard.
- `@@index([category, status])`: supports the category and status filters on the list.
- `@@index([userId, applicationStage])`: supports per-user application filters.
- `@@index([deadline, applicationStage])`: supports the optional deadline reminder query.
- `sourceUrl` has a unique constraint, which also creates an index.

## Enums

- `Category`: `INTERNSHIP`, `JOB`, `HACKATHON`, `COMPETITION`, `SCHOLARSHIP`, `RESEARCH`, `FELLOWSHIP`, `CAREER_PROGRAM`.
- `OpportunityStatus`: `DISCOVERED`, `SAVING`, `APPLIED`, `INTERVIEWING`, `OFFER`, `REJECTED`, `CLOSED`.
- `ApplicationStage`: `SAVED`, `PREPARING`, `READY_TO_APPLY`, `APPLIED`, `ASSESSMENT`, `INTERVIEW`, `SELECTED`, `REJECTED`.
- `RemotePreference`: `ANY`, `REMOTE`, `ONSITE`.
- `TaskKind`: `TASK`, `CHECKLIST`.

The same values are mirrored in `lib/validators/opportunity.ts` (`CATEGORY_VALUES`, `STATUS_VALUES`). If you add a value, update both places.

## Validation rules

These rules come from `opportunitySchema` in `lib/validators/opportunity.ts`:

| Field | Rule |
| --- | --- |
| `title`, `organization` | Required after trimming. |
| `category` | Must be a `Category` value. |
| `status` | Must be an `OpportunityStatus` value. Defaults to `DISCOVERED`. |
| `sourceUrl` | Empty, or a URL that parses and uses `http:` or `https:`. |
| `deadline` | Empty, or a valid date. |
| `deadlineTimezone` | Required; must be a valid IANA timezone. Defaults to `Asia/Kolkata`. |
| `requiredDocuments` | Array of non-empty strings. |
| Optional text fields | Trimmed; empty becomes `null`. |

## Deadline and timezone handling

- The create and edit forms accept a wall-clock value (`YYYY-MM-DDTHH:mm`) and a timezone.
- `zonedDateTimeLocalToUtc` in `lib/deadline.ts` converts that value to UTC. It takes two passes to correct for the timezone offset.
- `utcToZonedDateTimeLocal` converts the stored UTC value back to the wall-clock format for the edit form.
- `formatDeadlineInTimezone` formats a date for display in the stored timezone. See [Known Issues](known-issues.md), KI-1, for a defect in its default output.
- **Not verified:** conversions across daylight-saving transitions. The unit tests in `tests/deadline.test.ts` cover the basic cases; DST boundary cases are not covered.

## Migrations

Migrations live in `prisma/migrations/`. Apply them with `npx prisma migrate deploy` (or `npx prisma migrate dev` in development). The Phase 2 migrations add application stages, tasks, extended profile fields, resume sections, required skills, and the scholarship/research/fellowship/career program categories, and backfill `applicationStage` from the legacy `status` values. `20261227120000_phase6_ai_polish` adds the cached AI fit summary columns, reminder dedupe columns, and the `(deadline, applicationStage)` index. See KI-5 in [Known Issues](known-issues.md).
