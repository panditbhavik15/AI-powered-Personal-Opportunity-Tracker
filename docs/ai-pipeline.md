# AI Pipeline

**Status: implemented.** This document describes the current import flow. The import action sends page text to a model, validates the answer with a strict JSON schema and Zod, and pre-fills the manual review form with per-field status, quotes, and confidence. Nothing is saved until the user submits the form.

## Goal

Paste a link to an internship, job, hackathon, or competition, or paste the posting text directly. The app proposes structured fields. The user reviews the quotes, confidence levels, and any flagged fields, then confirms. This matches the repository description: "Paste a link, get structured deadlines, eligibility, and fit scores."

## Non-Goals

- No automatic save. Every record is confirmed by the user.
- No scraping behind a login or a paywall, and no bypass of `robots.txt`.
- No decision about a person's eligibility. The app shows the text it read, and the user judges it.
- No silent guessing. A missing or unclear field stays empty.

## Flow

```text
POST /opportunities/import  (Server Action, replaces the GET form)
        │
        ├─ 1. Validate the URL (isSafeHttpUrl) and the text length
        ├─ 2. Fetch the page (timeout, size cap, content-type check)
        ├─ 3. Extract text (readability-style strip of HTML)
        ├─ 4. Send text to the LLM with a strict JSON schema
        ├─ 5. Validate the answer with Zod (lib/validators/opportunity.ts)
        └─ 6. Render the existing create form, pre-filled, with field flags
                    │
                    └─ 7. User confirms → existing createOpportunity action
```

## Step Details

### 1. Input

- `sourceUrl`: HTTP(S) only, same rule as `isSafeHttpUrl`.
- `sourceText`: pasted text is optional, but it is the fallback when the fetch fails.
- The form becomes a POST Server Action so long text does not travel in the query string (KI-6).

### 2. Fetch

- Server-side only. Never fetch from the browser, to avoid CORS and key exposure.
- Timeout: 8 seconds. Maximum body: 2 MB.
- Accept `text/html` and `text/plain` only.
- Block private address ranges, to avoid server-side request forgery.

### 3. Text extraction

- Strip scripts, styles, and navigation.
- Keep the heading, the main body, and any deadline-like text.
- Cap the text sent to the model (for example 12,000 characters). Report if the text was cut.

### 4. Model call

- One prompt, one strict JSON schema, no free-form answer.
- Ask for `deadline` as a wall-clock string plus an IANA `deadlineTimezone`, because a bare date has no meaning without a zone. The schema in `prisma/schema.prisma` already stores `deadlineTimezone`.
- Ask for `evidence` per field: a short quote from the page. Fields without evidence are dropped.
- Temperature 0. Retry once on a schema error, then stop.

### 5. Validation

- Parse with Zod. Reuse the same rules as the manual form, so an extracted record cannot be less valid than a typed one.
- `category` must be one of `INTERNSHIP`, `JOB`, `HACKATHON`, `COMPETITION`.
- `deadline` must parse. An unclear date is dropped and flagged, never guessed.
- `sourceUrl` stays unique. A duplicate URL opens the existing record instead of a new one.

### 6. Review UI

- Pre-fill the create form. Mark each field as `extracted`, `empty`, or `needs check`.
- Show the quote under each extracted field.
- Show the model confidence level next to each field: `high`, `medium`, or `low`.
- Show the model name, so a user can see what filled the form.
- Confidence comes from the model answer. The UI only displays it. A field with no quote does not show a confidence badge.

### 7. Save

- Only on user submit, through the existing `createOpportunity` Server Action.
- No new write path.

## Fit Score

The fit score is a later step, and it must be explainable:

- Inputs: user skills, graduation year, location and remote preference, and interests. Stored per user once authentication exists (KI-3).
- Output: a 0–100 number plus a short list of reasons ("matches your React skill", "deadline in 3 days", "requires a Master's degree").
- The score never hides or reorders deadlines. The list stays sorted by deadline.
- No score when the profile is empty. Show "add your profile" instead of a made-up number.

## Failure Handling

| Case | Behavior |
| --- | --- |
| Fetch timeout or network error | Switch to the manual form, with `sourceUrl` filled. Show a short reason. |
| Page is not HTML | Manual form only. |
| Model timeout or rate limit | Manual form only. Log the failure. |
| Model answer fails the schema | Retry once, then manual form only. |
| Deadline unclear | Field is empty and flagged. Never guessed. |
| Duplicate `sourceUrl` | Open the existing record. |

## Configuration and Cost

- `AI_EXTRACTION_ENABLED` — off by default. When off, the import page keeps the manual handoff behavior and does not call the model.
- `GEMINI_API_KEY` — server-side only. When `AI_EXTRACTION_ENABLED=true` but this key is empty, the import action skips the fetch and the model call and shows a quiet notice on the review form.
- `AI_PROVIDER_API_KEY` — server-side only. Use this key for any OpenAI-compatible provider, or use `GEMINI_API_KEY` for the Gemini OpenAI-compatible endpoint.
- `AI_MODEL` — model name for the provider adapter.
- `AI_PROVIDER_BASE_URL` — optional base URL for the provider adapter. Defaults to the OpenAI API, or to the Gemini endpoint when only `GEMINI_API_KEY` is set.
- Log the token count and the result per request, so cost is visible.
- Rate limit per user session before authentication exists.

## Privacy

- Posting text can contain personal data. Send only the extracted page text, and say so on the import page.
- Do not store fetched pages. Store the fields and the evidence quotes only.
- Never log full model input at info level.

## Tests That Cover the Flow

- Schema validation of a good, a partial, and a bad model answer (`tests/extract-opportunity.test.ts`, `tests/extraction-schema.test.ts`).
- Fetch failure, timeout, and non-HTML content type (`tests/fetch-page.test.ts`).
- Duplicate `sourceUrl` opens the existing record (`tests/import-ai.test.ts`).
- Import page works with `AI_EXTRACTION_ENABLED=false` (`tests/import-ai.test.ts`).
- AI key missing: skip fetch and model, show a quiet notice, no throw (`tests/import-ai.test.ts`).
- End-to-end import flow with mocked fetch and model: valid JSON pre-fills fields, quotes, and confidence; page timeout, model timeout, malformed JSON, wrong JSON shape, and invalid URLs all fall back to the manual form without throwing (`tests/import-e2e.test.ts`).
- No record is written until the user submits (`tests/import-ai.test.ts`, `tests/import-e2e.test.ts`).
