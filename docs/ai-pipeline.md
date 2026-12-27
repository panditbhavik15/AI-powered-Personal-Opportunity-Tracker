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
- Resolve DNS, reject private/loopback/link-local/reserved addresses, then connect only to a checked address using an `undici` connector pinned to that IP while keeping the original hostname and TLS SNI. Every redirect hop is checked again. This prevents SSRF and DNS rebinding.
- `fetchPage` returns `{ ok: true, text, contentType, finalUrl, truncated }` with clean text already capped, or `{ ok: false, reason, message }`. `fetchPageText` is a thin wrapper that returns the text or null.

### 3. Text extraction

- Strip scripts, styles, and navigation.
- Keep the heading, the main body, and any deadline-like text.
- Cap the text sent to the model at 12,000 characters and report `truncated` when text was cut.

### 4. Model call

- One prompt, one strict JSON schema, no free-form answer.
- Ask for `deadline` as a wall-clock string plus an IANA `deadlineTimezone`, because a bare date has no meaning without a zone. The schema in `prisma/schema.prisma` already stores `deadlineTimezone`.
- Ask for `evidence` per field: a short quote from the page. Fields without evidence are dropped.
- Temperature 0. Retry once on a schema error, then stop.

### 5. Validation

- The extraction step checks the model answer against a strict JSON schema (`lib/ai/extraction-schema.ts`) and only light deadline format checking: a deadline must look like `YYYY-MM-DD` or `YYYY-MM-DDTHH:mm`. It does not convert to UTC and does not re-run the manual form schema.
- The review builder (`lib/ai/import-review.ts`) owns the full form-side validation. It converts the deadline with `zonedDateTimeLocalToUtc`, runs the shared Zod schema (`lib/validators/opportunity.ts`), and clears any value that fails a rule (for example an impossible date such as `2026-02-30`, or a category outside the four allowed values). Cleared values are marked "needs check".
- `category` must be one of `INTERNSHIP`, `JOB`, `HACKATHON`, `COMPETITION`.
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

## Batch Import

`/opportunities/import/batch` accepts up to five links in a textarea and submits them to the `batchImportAction` Server Action.

- Links are split on whitespace, trimmed, validated with `isSafeHttpUrl`, and checked for repeats inside the batch.
- The signed-in user is required before any work runs. Invalid links and repeated links are marked in the queue and skipped.
- With AI off, or with no model key, the action returns a manual queue: each link opens in the existing create form with just `sourceUrl` filled. Nothing is fetched or written.
- With AI on, links are processed strictly one at a time in input order. Each link is checked for an existing `sourceUrl` owned by the user, checked against the shared AI import rate limit (`ai-import:<userId>`, 5 per 10 minutes), fetched, extracted, and turned into the same review values and per-field evidence map as single import.
- A duplicate, rate-limited link, fetch failure, extraction failure, or per-item error becomes a queue item with its own status/message; the rest of the batch continues.
- The queue UI lets the user open one ready or manual item at a time in the existing `createOpportunityAction` form. No row is saved by the batch action itself.

## Cached Fit Summary

The opportunity detail page includes an optional "Why This Fits You" panel (`lib/ai/fit-summary.ts`, `lib/actions/fit-summary.ts`).

- Generation is explicit (button click), requires the AI flag and a configured model key, requires a non-empty profile, and is rate-limited per user (`ai-fit-summary:<userId>`, 10 per 10 minutes).
- The prompt receives only saved profile fields (no resume/portfolio URLs), saved opportunity fields, a capped source-text excerpt, and deterministic fit reasons. No contacts or raw resume data are sent.
- The cache key is a SHA-256 hash of the prompt version, the scoring-relevant profile fields, and the opportunity fields sent to the model. `updatedAt` is excluded so saving a summary does not invalidate itself. Editing the profile or listing produces a new key; a stored summary is only shown when its key matches the current one.
- The model returns `{ summary }`, validated by a strict Zod schema with one retry on invalid JSON/schema errors. It is instructed not to invent facts, claim eligibility or selection, or mention numeric scores/probabilities. The deterministic fit score, recommendation, and eligibility panels remain separate and authoritative.
- Results are stored on the opportunity row with model name and generation timestamp. Logs contain model, latency, usage, attempt, and outcome only.

## Provider-Native Structured Output

Set `AI_STRUCTURED_OUTPUT=true` (or `json_schema`) to send `response_format: { type: "json_schema", json_schema: { name, strict: true, schema } }` for import extraction, resume parsing, and fit summaries. The schema is generated with Zod v4 `z.toJSONSchema` from the same schema used for validation. The default remains `{ type: "json_object" }` because not every OpenAI-compatible provider supports JSON Schema mode. Validation and the one-retry rule do not change.

## Deadline Reminders

Deadline reminders are optional and inactive unless configured on the server. The cron endpoint is `GET`/`POST /api/reminders/deadlines` (`app/api/reminders/deadlines/route.ts`), and the proxy lets only that exact path bypass the browser session check; the route authenticates itself with `Authorization: Bearer <CRON_SECRET>` using a constant-time comparison.

- Required env: `CRON_SECRET`, `RESEND_API_KEY`, `REMINDER_FROM_EMAIL`. Optional: `APP_BASE_URL` (links in the email, default `http://localhost:3000`) and `REMINDER_WINDOW_HOURS` (default 48, clamped to 168).
- Missing `CRON_SECRET` or missing email settings return `503` with no database query or email sent. A missing/wrong bearer token returns `401`.
- The runner selects opportunities whose deadline is between now and the window, whose `applicationStage` is `SAVED`, `PREPARING`, or `READY_TO_APPLY`, and whose `reminderSentForDeadline` is not the same deadline. Selecting on the deadline timestamp lets a moved deadline trigger a new reminder.
- Email is sent through the Resend HTTP API. A failed send does not mark the row. A successful send updates `reminderSentAt` and `reminderSentForDeadline`; update failures are counted and logged. Logs include the opportunity ID and outcome/reason only, never the recipient email or message body.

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

- `AI_EXTRACTION_ENABLED` — off by default. Set to `true` to enable the import flow and the review UI. When off, the import page keeps the manual handoff and does not call the model.
- `AI_PROVIDER_API_KEY` or `GEMINI_API_KEY` — server-side only. Either key enables the extraction step. When `AI_EXTRACTION_ENABLED=true` but neither key is set, the import action skips the fetch and the model call and shows a quiet notice on the review form. The notice is key-agnostic because the provider accepts more than one key.
- `AI_MODEL` — model name for the OpenAI-compatible provider adapter. Required when extraction is enabled.
- `AI_PROVIDER_BASE_URL` — optional base URL for the provider adapter. Defaults to the OpenAI API, or to the Gemini OpenAI-compatible endpoint when only `GEMINI_API_KEY` is set.
- `AI_STRUCTURED_OUTPUT` — optional, off by default. Set to `true` (or `json_schema`) to request provider-native JSON Schema output.
- Log the token count and the result per request, so cost is visible.
- Rate limit per user: 5 AI imports per 10 minutes (shared by single and batch import); fit summaries have a separate limit of 10 per 10 minutes.

## Privacy

- Posting text can contain personal data. Send only the extracted page text, and say so on the import page.
- Do not store fetched pages. Store the fields and the evidence quotes only.
- Never log full model input at info level.

## Tests That Cover the Flow

- Extraction step: good, partial, and bad model answers; empty text; retry on invalid JSON and on a schema error; no retry on provider timeout, rate limit, or config error; code-fence wrapping; text cap; empty fields stay empty; fields without evidence are dropped; a deadline that does not look like ISO is dropped and never guessed; spaces instead of the `T` separator are dropped (`tests/extract-opportunity.test.ts`, `tests/extraction-schema.test.ts`).
- Fetch failure, timeout, blocked address, robots.txt, non-HTML content type, and size cap (`tests/fetch-page.test.ts`).
- Import review builder: per-field status and evidence, date-only deadlines marked needs check with 23:59, invalid deadlines cleared, bad values cleared by the shared Zod schema, empty fields marked empty, default timezone marked empty when the page gave no zone, and impossible ISO dates such as `2026-02-30` flagged (`tests/import-ai.test.ts`).
- Feature flag: `isAiExtractionEnabled` and `isAiKeyConfigured` accept an explicit env object; `isAiKeyConfigured` accepts either `AI_PROVIDER_API_KEY` or `GEMINI_API_KEY`; when no key is configured the import action shows the quiet notice and skips fetch and model (`tests/import-ai.test.ts`, `tests/import-e2e.test.ts`).
- Duplicate `sourceUrl` opens the existing record and skips fetch and model (`tests/import-ai.test.ts`, `tests/import-e2e.test.ts`).
- Import page works with `AI_EXTRACTION_ENABLED=false` and keeps the manual handoff (`tests/import-ai.test.ts`).
- End-to-end import flow with mocked fetch and model: valid JSON pre-fills fields, quotes, and per-field confidence; page timeout, model timeout, malformed JSON, wrong JSON shape, and invalid URLs all fall back to the manual form without throwing; pasted text works when no URL is given (`tests/import-e2e.test.ts`).
- Quiet-notice path and feature-flag-off path return before any fetch or model call (`tests/import-e2e.test.ts`).
- No record is written until the user submits (`tests/import-ai.test.ts`, `tests/import-e2e.test.ts`).
- DNS-pinned connector keeps the original hostname/SNI and connects to the checked address; clean text and truncation flag (`tests/fetch-page.test.ts`).
- Provider-native `response_format` request bodies and opt-in flag (`tests/provider.test.ts`, `tests/extract-opportunity.test.ts`, `tests/resume.test.ts`).
- Batch parsing, sequential processing, duplicates, invalid links, fallbacks, rate limits, and no writes (`tests/batch-import.test.ts`).
- Fit summary schema, cache key/invalidation, model retries, action cache hit/miss, ownership, and AI-off handling (`tests/fit-summary.test.ts`, `tests/fit-summary-action.test.ts`).
- Reminder selection, dedupe by deadline, email escaping, Resend adapter, failure isolation, cron auth, and unconfigured behavior (`tests/deadline-reminders.test.ts`, `tests/deadline-reminder-route.test.ts`, `tests/proxy-auth.test.ts`).

## Confidence Badges

- Each extracted field shows a status (`Extracted`, `No value found`, `Needs check`) and, when the model returned a quote, a confidence level (`High`, `Medium`, `Low`).
- Confidence comes from the model answer, per field, through `evidence[field].confidence`. The extraction result no longer carries a separate top-level `confidence` field; the review builds each field's confidence from the evidence.
- A field with no quote shows no confidence badge.
