# Contributing to OpportunityOS

Thank you for contributing to OpportunityOS. Please read our [Code of Conduct](CODE_OF_CONDUCT.md) and [Security and Safety Policy](SECURITY.md) before opening an issue or pull request.

## Ways to Contribute

- **Bug reports**: Include reproduction steps, expected vs. actual behavior, and environment details.
- **Feature proposals**: Open an issue first for schema changes, new dependencies, or external integrations so scope stays focused.
- **Pull requests**: Keep changes small, well-typed, and covered by unit tests where non-trivial logic is added or changed.

## Local Setup

1. Fork and clone the repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and configure `DATABASE_URL` for your local or Supabase Postgres database.
4. Run Prisma migrations:
   ```bash
   npx prisma migrate dev
   ```
5. Start the dev server:
   ```bash
   npm run dev
   ```

## Coding Standards

- **TypeScript**: Strict mode is enabled; do not introduce `any` types.
- **Server-first**: Use Next.js Server Components by default; add `"use client"` only where client interactivity or state is required.
- **Validation**: Validate all Server Action and form inputs with Zod schemas in `lib/validators/`.
- **Accessibility & Styling**: Use Tailwind theme tokens in `tailwind.config.ts`, preserve WCAG AA contrast in light and system dark modes, and ensure visible `focus-visible` states and proper labels.
- **Secrets**: Never commit `.env` files, API keys, or database credentials.

## Pull Request Checklist

Before submitting a PR, verify all checks pass locally:

```bash
npm test
npm run build
npx prisma migrate status
```

## Licensing

By contributing to OpportunityOS, you agree that your contributions will be licensed under the [Apache License, Version 2.0](LICENSE).
