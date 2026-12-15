# OpportunityOS — Build Prompt Document

Use this document to drive an AI coding agent (Freebuff, Claude Code, Cursor, etc.) to build the roadmap in `docs/BUILD-ROADMAP.md`. Copy the **Master Prompt** first, then one **Phase Prompt** per milestone.

---

## Master Prompt (paste once at the start of every session)

```text
You are working on OpportunityOS, a Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, Prisma 6 + MySQL, Zod v4, Vitest project.

Repository rules:
- Read README.md, docs/ai-pipeline.md, docs/architecture.md, docs/data-model.md, and AGENTS.md before any change.
- Follow existing patterns: Server Actions in lib/actions/, Zod schemas in lib/validators/, Prisma singleton in lib/db.ts.
- Every Server Action must call requireUserId() and scope all reads and writes to the signed-in user.
- Use Zod v4 for all input and output validation. Do not add a new validation library.
- Do not auto-save any opportunity. The user always confirms before a row is written.
- AI code is server-only. Never expose API keys or call the LLM from the browser.
- Any AI failure must fall back to the manual form. Extraction must never block the manual path.
- Keep AI behind AI_EXTRACTION_ENABLED (default false). When off, current behavior and tests must not change.
- Add unit tests for every new function. Run npm test and npm run build before reporting done.
- Do not add dependencies unless the phase prompt says so. Explain every new dependency in one line.
- Do not change unrelated code. Keep diffs small and focused.
- Report what you changed, what you tested, and anything you could not verify.

Work one phase at a time. Stop after the phase is complete and its tests pass.
```

---

## Phase 1 Prompt — Harden the foundation

```text
Implement Phase 1 of docs/BUILD-ROADMAP.md.

1. Add AI_EXTRACTION_ENABLED, AI_PROVIDER_API_KEY, and AI_MODEL to .env.example with safe empty/default values. Do not add real secrets.
2. Create lib/rate-limit.ts: an in-memory token bucket keyed by user id (and IP fallback). Export a checkRateLimit(key, limit, windowMs) function with tests in tests/rate-limit.test.ts.
3. Add an auth smoke test in tests/auth.test.ts covering: unauthenticated redirect, /setup lock after first user, and successful login cookie.
4. Check whether the Prisma audit findings (KI-7) can be fixed by an upgrade. If the upgrade breaks tests or build, revert and leave KI-7 open with a note.

Run npm test and npm run build. Report results.
```

---

## Phase 2 Prompt — Safe page fetcher

```text
Implement Phase 2 of docs/BUILD-ROADMAP.md.

Create lib/ai/fetch-page.ts and lib/ai/extract-text.ts with tests.

Requirements for fetch-page.ts:
- Only HTTP(S) URLs, reuse isSafeHttpUrl.
- Resolve DNS, reject private, loopback, link-local, and reserved IP ranges, then connect to the checked address (prevents SSRF and DNS rebinding).
- Timeout 8 seconds. Max response body 2 MB. Accept only text/html and text/plain.
- Respect robots.txt. Do not bypass logins or paywalls.
- Return a typed result object: { ok: true, text, contentType, truncated } or { ok: false, reason }.
- Never throw to the caller on network or validation errors.

Requirements for extract-text.ts:
- Strip script, style, nav, footer, and comments.
- Keep headings and main body text. Cap output at 12,000 characters and set truncated=true when cut.
- No HTML-to-markdown library unless necessary; if used, justify it.

Tests: invalid URL, private IP, timeout, non-HTML content type, oversized body, truncation flag, robots.txt block.
```

---

## Phase 3 Prompt — Structured LLM extraction

```text
Implement Phase 3 of docs/BUILD-ROADMAP.md.

Create:
- lib/ai/extraction-schema.ts: Zod v4 schema for the model answer. Fields: title, organization, category (INTERNSHIP | JOB | HACKATHON | COMPETITION), deadline (wall-clock string or null), deadlineTimezone (IANA, default Asia/Kolkata), eligibility, requiredDocuments (string[]), stipendOrPrize, location, isRemote. Each field has evidence (short quote from the page) and confidence (high | medium | low).
- lib/ai/provider.ts: adapter for an OpenAI-compatible chat completions endpoint. Read base URL, key, and model from env. Temperature 0. Request JSON output. No other provider code in this file.
- lib/ai/extract-opportunity.ts: build the prompt, call the provider, parse with Zod, retry once on schema failure, then return a typed error. Drop any field without evidence. Never guess a date.
- Log model name, token counts, latency, and outcome. Never log full page text at info level.

Tests with a mocked provider: good answer, partial answer, bad JSON, schema failure then successful retry, timeout, rate limit.
No database writes. No UI changes in this phase.
```

---

## Phase 4 Prompt — Wire AI import and review UI

```text
Implement Phase 4 of docs/BUILD-ROADMAP.md.

Update lib/actions/import.ts and app/opportunities/import:
1. Keep the URL and text validation.
2. When AI_EXTRACTION_ENABLED is false, keep current behavior exactly.
3. When true: apply rate limit, fetch page (or use pasted text if fetch fails), extract fields, validate with existing opportunity validators.
4. If sourceUrl already exists, return the existing opportunity id and show a link instead of a new form.
5. Return per-field status: extracted | empty | needs check, with evidence quotes and the model name.
6. Render the existing create form pre-filled. Show the status marker and evidence under each field. Show the model name. Show a privacy note that only page text is sent to the model.
7. Any failure returns the manual form with sourceUrl filled and a short reason. Extraction must never block the manual path.
8. Saving uses the existing createOpportunity action only. No new write path.

Tests: flag off path unchanged, success path with mocked provider, fetch failure fallback, provider failure fallback, duplicate URL, no row written before user submit.
Run npm test and npm run build.
```

---

## Phase 5 Prompt — Profile and fit score

```text
Implement Phase 5 of docs/BUILD-ROADMAP.md.

1. Add a UserProfile model (1:1 with User): skills (Json), graduationYear (Int?), location (String?), remotePreference (enum), interests (Json). Add a Prisma migration.
2. Add /profile page with a Zod-validated form to edit the profile. Require auth.
3. Create lib/fit-score.ts: a deterministic, rule-based score from 0 to 100 with a reasons array. Rules: skill match, graduation year, location/remote, interests/category, deadline urgency.
4. Show score and reasons on the opportunity detail page. Empty profile shows "Add your profile to see your fit score", never a number.
5. Do not change list sorting. Deadlines stay primary. The score never hides deadlines.
6. Tests: empty profile, full profile, each rule, reasons non-empty.
Run npm test and npm run build.
```

---

## Short prompt (one-shot, if you want the agent to plan only)

```text
Read docs/ai-pipeline.md, docs/known-issues.md, and prisma/schema.prisma in the OpportunityOS repository. Then produce a step-by-step implementation plan for the AI extraction pipeline and fit score. Respect the non-goals: no auto-save, no scraping behind login or paywall, no silent guessing, manual fallback on every failure, feature flag default off. List files to create or change, tests to add, and risks. Do not write code yet.
```
