# Git Strategy & Branch Protection

## Repository & History

- **Remote:** `https://github.com/panditbhavik15/AI-powered-Personal.git` (`public`)
- **Primary branch:** `main`
- **History policy:** Existing history on `main` (`ce0120d` through `dbe1832`) is preserved untouched — no `git push --force` or history rewriting.
- **Commit convention:** Use Conventional Commits going forward:
  - `feat:` new functionality
  - `fix:` bug fixes and security hardening
  - `ci:` workflow and automation changes
  - `docs:` documentation updates
  - `refactor:` internal restructuring without behavior change
  - `chore:` tooling/generated maintenance

## CI Workflows

- `.github/workflows/typescript.yml` — Runs on `push` and `pull_request` to `main`: `npm ci`, `npx prisma generate`, `npx tsc --noEmit`, `npm test`, `npm run build`.
- `.github/workflows/cross-language.yml` — Integration gate (`integration-gate`) running on `pull_request` to `main`.
- **Skipped / Deferred Workflows:**
  - `.github/workflows/kotlin.yml` — **Skipped** (Phase 7 Kotlin hard gate did not pass; no `android/` directory).
  - `.github/workflows/rust.yml`, `.github/workflows/go.yml`, `.github/workflows/python.yml` — **Deferred** until Phases 5 and 7 create `rust/`, `go/notify/`, and `python/eval/` so CI on `main` does not fail on missing working directories.
  - Note: `package.json` currently has no ESLint dependency/`lint` script, so `typescript.yml` checks types via `npx tsc --noEmit`.

## Branch Protection (`main`)

Configure in **GitHub → Settings → Branches → Add branch protection rule**:

- **Branch name pattern:** `main`
- **Require a pull request before merging:** Enabled
- **Require status checks to pass before merging:** Enabled
  - Required check: `integration-gate` (from `.github/workflows/cross-language.yml`)
- **Do not allow bypassing the above settings:** Enabled
- *[Screenshot placeholder: add a screenshot of the GitHub `main` branch protection rule once configured in the repository UI.]*

> **Note:** On free-tier private repositories, GitHub branch protection rules may be unavailable. Keep the repository public or rely on the local hook fallback below.

## Local Pre-Push Hook Fallback

A local hook at `.git/hooks/pre-push` runs before `git push`:

- Runs `npm test` (and `cargo test` inside `rust/` once `rust/Cargo.toml` and `cargo` are present).
- Because `.git/hooks/` is local-only (not versioned by Git) and can be bypassed with `git push --no-verify`, CI (`integration-gate`) remains the authoritative check.
