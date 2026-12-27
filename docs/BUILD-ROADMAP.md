# OpportunityOS — Full Build Roadmap

Repository: `panditbhavik15/AI-powered-Personal-Opportunity-Tracker`

This roadmap turns the current app (manual tracker + import handoff) into the promised product: **paste a link, get structured deadlines, eligibility, and fit scores**. Each phase is small, testable, and shippable on its own.

---

## 0. Where the project stands today

| Area | Status |
| --- | --- |
| Next.js 16 + React 19 + TypeScript + Tailwind v4 | Ready |
| Prisma 7 + MySQL 8.4, committed migrations | Ready |
| Email/password auth (JWT cookie, first-account setup) | Ready |
| Opportunity CRUD, dashboard, filters, detail/edit pages | Ready |
| Import page (`/opportunities/import`) — POST Server Action handoff | Ready (AI + manual) |
| AI extraction pipeline | Ready |
| Fit score + user profile | Ready |
| Phase 6 optional polish (cached fit summary, batch import, structured output, optional deadline reminders) | Ready |
| Dependency audit (KI-7: 4 high findings in Prisma toolchain) | Fixed (Prisma 7 upgrade) |

Design reference: `docs/ai-pipeline.md`. Known issues: `docs/known-issues.md`.

---

## Phase 1 — Harden the foundation (1–2 days)

Goal: clean base before adding AI code.

- [x] Fix KI-7: evaluate the Prisma major upgrade in a branch, run `npm test`, `npm run build`, and `npm run test:upgrade`. Merge only if green; otherwise document why it stays open.
- [x] Add `.env.example` entries: `AI_EXTRACTION_ENABLED=false`, `AI_PROVIDER_API_KEY=`, `AI_MODEL=`.
- [x] Add a minimal `RateLimiter` utility in `lib/` (in-memory token bucket per user id / IP). Needed by the AI route.
- [x] Add an auth-flow smoke test (login, `/setup` lock-out, redirect to `/login`).

**Done when:** CI is green, no new audit findings, env names documented.

---

## Phase 2 — Server-side page fetcher (2–3 days)

Goal: get clean text from a safe URL, with hard limits.

- [x] `lib/ai/fetchPage.ts`:
  - Accept only HTTP/HTTPS via existing `isSafeHttpUrl`.
  - Block private/loopback/link-local IP ranges (resolve DNS first, check the address, then connect).
  - Timeout 8 s, max body 2 MB, accept `text/html` and `text/plain` only.
  - Respect `robots.txt` (use `robots-parser` or a small parser); no login/paywall bypass.
- [x] `lib/ai/extractText.ts`: strip `<script>`, `<style>`, `<nav>`, `<footer>`; keep headings + body; cap at 12,000 chars; return `{ text, truncated }`.
- [x] Unit tests: bad URL, private IP, timeout, non-HTML content type, oversized body, truncation flag.

**Done when:** fetcher never throws to the caller; every failure returns a typed result.

---

## Phase 3 — LLM extraction with strict schema (3–5 days)

Goal: turn page text into validated opportunity fields with evidence.

- [x] `lib/ai/schema.ts`: Zod schema for the model answer:
  - `title`, `organization`, `category` (enum), `deadline` (wall-clock string), `deadlineTimezone` (IANA, default `Asia/Kolkata`), `eligibility`, `requiredDocuments` (string[]), `stipendOrPrize`, `location`, `isRemote`.
  - Per-field `evidence` quote and `confidence` (`high` | `medium` | `low`).
- [x] `lib/ai/provider.ts`: provider adapter (OpenAI-compatible chat completions works with most free-tier and paid providers). Read key only from `AI_PROVIDER_API_KEY`; temperature 0; JSON-mode / structured output; model name from `AI_MODEL`.
- [x] `lib/ai/extractOpportunity.ts`: build prompt, call provider, parse with Zod, retry once on schema failure, then return a clear error.
- [x] Drop any field that has no evidence. Never guess a date. A deadline that does not parse is dropped and flagged.
- [x] Log model name, token counts, latency, and outcome (never full page text at info level).
- [x] Tests with mocked provider: good answer, partial answer, bad JSON, schema failure + retry, timeout, rate limit.

**Done when:** extraction is a pure server function with full test coverage and zero writes to the DB.

---

## Phase 4 — Wire extraction into `/opportunities/import` (2–3 days)

Goal: user pastes a link or text, sees a pre-filled form, confirms.

- [x] Extend `startImportAction` in `lib/actions/import.ts`:
  1. Validate URL + text length.
  2. If `AI_EXTRACTION_ENABLED=true`: check rate limit → fetch → extract → validate.
  3. Check duplicate `sourceUrl`; if found, return `{ duplicateId }` and link to the existing record.
  4. Return extracted fields + per-field status (`extracted` / `empty` / `needs check`) + evidence quotes + model name.
- [x] Any failure (timeout, rate limit, non-HTML, schema fail) falls back to the manual form with `sourceUrl` filled and a short reason. Extraction never blocks the manual path.
- [x] Review UI: pre-fill the existing create form, show a status marker and evidence quote under each field, show the model name, show the privacy note ("we send only the page text to the model").
- [x] Save goes only through the existing `createOpportunity` action. No new write path.
- [x] Feature flag off → exact current behavior.
- [x] Tests: flag off path, extraction success path, fallback on failure, duplicate URL, no row written before submit.

**Done when:** with `AI_EXTRACTION_ENABLED=false` all existing tests pass unchanged; with `true` and a mocked provider the full flow works end to end.

---

## Phase 5 — User profile + explainable fit score (4–5 days)

Goal: score each opportunity against the user, with reasons.

- [x] Prisma: add `UserProfile` model (1:1 with `User`): `skills` (Json), `graduationYear` (Int?), `location` (String?), `remotePreference` (enum), `interests` (Json). Add migration.
- [x] `/profile` page + Zod-validated form to edit the profile.
- [x] Fit score (0–100) computed **locally** from profile + opportunity fields (no LLM needed for v1):
  - Skill match, graduation-year eligibility, location/remote match, interest/category match, deadline urgency.
  - Output `{ score, reasons: string[] }`. Reasons are short human sentences.
- [x] Show score + reasons on the detail page. Optional small badge in the list.
- [x] Empty profile → show "Add your profile to see your fit score", never a fake number.
- [x] The list stays sorted by deadline. The score never hides or reorders deadlines.
- [x] Tests: empty profile, full profile, each scoring rule, reasons are present and non-empty.

**Done when:** score is deterministic, explainable, and covered by unit tests; no deadline behavior changes.

---

## Phase 6 — Optional AI polish (future, only after Phases 1–5 ship)

- [x] Optional LLM-written "why this fits you" summary (cached per opportunity + profile version).
- [x] Batch import: paste up to 5 links, process one by one, show a review queue.
- [x] Email/reminder notifications for closing deadlines (needs an email service). The protected endpoint is `/api/reminders/deadlines`; it uses Resend and stays inactive until `CRON_SECRET`, `RESEND_API_KEY`, and `REMINDER_FROM_EMAIL` are configured.
- [x] Structured output upgrade to provider-native tool/JSON schema once the adapter is stable (opt-in with `AI_STRUCTURED_OUTPUT=true`; JSON object mode remains the default).

---

## Cross-cutting requirements (all phases)

- Server Actions call `requireUserId()` and scope every read/write to the signed-in user.
- Zod v4 is the single validation layer; extracted records obey the same validators as typed ones.
- No secrets in client bundles. API key is read only on the server.
- No record is saved without user confirmation.
- Every new failure mode falls back to the manual path.
- `npm test` and `npm run build` must pass on every PR.
- No new dependency without a clear reason; prefer small, maintained packages.

## Suggested milestone sizes

| Milestone | Phases | Output |
| --- | --- | --- |
| M1 | 1 | Clean base, flag + env ready |
| M2 | 2–3 | Extraction library with tests |
| M3 | 4 | Live AI import with review UI |
| M4 | 5 | Profile + explainable fit score |
| M5 | 6 | Polish and optional features |

## Top risks and mitigations

| Risk | Mitigation |
| --- | --- |
| SSRF via user-supplied URL | DNS resolve → block private ranges → connect to the checked IP; timeout + size cap |
| Hallucinated deadlines or eligibility | Evidence quote required per field; Zod parse; empty + flagged on doubt |
| Provider cost or rate limits | Per-user rate limit, 12k char cap, token logging, feature flag |
| Free-tier provider changes | Adapter isolated in `lib/ai/provider.ts` |
| Breaking existing manual import | Feature flag off must keep current tests passing |
