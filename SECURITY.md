# Security and Safety Policy

## Reporting a Vulnerability

If you discover a security vulnerability or safety issue in OpportunityOS, **do not open a public GitHub issue**.

Instead, please report it privately by emailing `panditbhavik67@gmail.com` with:

- A description of the issue and potential impact
- Steps to reproduce or a minimal proof of concept
- Any suggested remediation, if known

We aim to acknowledge reports within 72 hours and coordinate a fix before public disclosure.

## Supported Versions

Security fixes apply to the latest commit on the `main` branch.

## Security & Safety Practices

- **Credential Hygiene**: Never commit `.env`, `DATABASE_URL`, API keys, or service tokens. Keep secrets in environment variables only (`.env` is gitignored; use `.env.example` for placeholders).
- **Input Validation**: All user and form inputs handled by Server Actions must be validated with Zod schemas before reaching Prisma or the database.
- **Database Safety**: Use Prisma's parameterized queries (or tagged `$queryRaw` templates if raw SQL is ever required) — never string-concatenated SQL.
- **Safe External Links & Ingestion**:
  - External opportunity URLs rendered in the UI must use `rel="noopener noreferrer"` and validate `http`/`https` schemes.
  - Automated scrapers or ingestion workers (when enabled) must respect `robots.txt`, enforce rate limits, and use request timeouts.
- **Sign-in Throttling**: `/login` counts failed attempts per email and per client IP. Five failures within 15 minutes lock that key for 15 minutes. The counters live in process memory, so a server restart clears them.
- **Privacy & User Safety**: Do not store or expose personal credentials, private tokens, or unredacted PII in logs or error responses.
