# Data Model

The schema lives in `prisma/schema.prisma`. There is one model, `Opportunity`, and two enums.

## `Opportunity`

| Field | Prisma type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `String` (`cuid()`) | yes | generated | Primary key. |
| `createdAt` | `DateTime` | yes | `now()` | Set on insert. |
| `updatedAt` | `DateTime` | yes | — | Maintained by Prisma on update. |
| `title` | `String` | yes | — | Trimmed; must not be empty. |
| `organization` | `String` | yes | — | Trimmed; must not be empty. |
| `category` | `Category` | yes | — | `INTERNSHIP`, `JOB`, `HACKATHON`, `COMPETITION`. |
| `sourceUrl` | `String?` | no | — | **Unique.** Must be an `http:` or `https:` URL when present. |
| `sourceText` | `String?` | no | — | Raw posting text. Shown on the detail page. |
| `deadline` | `DateTime?` | no | — | Stored in UTC. |
| `deadlineTimezone` | `String` | yes | `Asia/Kolkata` | IANA timezone name. Validated on input. |
| `location` | `String?` | no | — | Free text. |
| `isRemote` | `Boolean` | yes | `false` | |
| `stipendOrPrize` | `String?` | no | — | Free text. |
| `eligibility` | `String?` | no | — | Free text. |
| `requiredDocuments` | `String[]` | yes | `[]` | Entries are trimmed; empty entries are dropped. |
| `status` | `OpportunityStatus` | yes | `DISCOVERED` | |
| `notes` | `String?` | no | — | Free text. |

### Indexes

- `@@index([deadline])`: supports deadline ordering and the upcoming-deadline query on the dashboard.
- `@@index([category, status])`: supports the category and status filters on the list.
- `sourceUrl` has a unique constraint, which also creates an index.

## Enums

- `Category`: `INTERNSHIP`, `JOB`, `HACKATHON`, `COMPETITION`.
- `OpportunityStatus`: `DISCOVERED`, `SAVING`, `APPLIED`, `INTERVIEWING`, `OFFER`, `REJECTED`, `CLOSED`.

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

No migration files are committed. `prisma/` contains only `schema.prisma`. A new database must be created either with `npx prisma migrate dev --name init` (which creates the first migration locally) or with `npx prisma db push` for a throwaway database. See KI-5 in [Known Issues](known-issues.md).
