# Privacy Policy

OpportunityOS ("the app") is a self-hosted application. This policy describes what data the app stores and how it is used.

## Data we store

- **Account data**: your email address and a hashed password (bcrypt). We never store your password in plain text.
- **Opportunity data**: titles, organizations, categories, deadlines, locations, eligibility, notes, and any pasted source text or source URL you save.
- **Session data**: a signed session cookie in your browser. The cookie holds your user id and email; it does not hold your password.

## How data is used

- Your data is used only to run the app for you: showing your dashboard, listing your opportunities, and (when enabled) extracting fields from a pasted posting.
- If you use the import feature with an AI provider configured, the pasted URL or text may be sent to that provider to extract fields. Do not paste content you do not want shared with that provider.
- We do not sell, share, or monetize your data.

## Storage and security

- Data is stored in the PostgreSQL database configured by the operator (you, or whoever hosts the app).
- Passwords are hashed with bcrypt before storage.
- Sessions use signed, httpOnly cookies.

## Retention and deletion

- Your data stays until you delete it or the operator removes the database.
- You can delete individual opportunities in the app. Account deletion is not yet available in the UI; contact the operator to remove your account.

## Third parties and data processors

- The app does not include analytics, advertising, or tracking scripts.
- **Database**: data is stored in a PostgreSQL database provided by the operator. If you use Supabase, Supabase stores your data under their terms.
- **AI provider**: when the import feature is enabled, pasted URLs or text may be sent to an AI provider (such as OpenAI, Google Gemini, or Groq) to extract fields. That provider becomes a data processor for that content. Do not paste content you do not want shared with that provider.
- Dependencies (Next.js, Prisma, and others) are open-source libraries; see THIRD_PARTY_NOTICES.md.

## Contact

Questions about privacy: open an issue at https://github.com/panditbhavik15/AI-powered-Personal-Opportunity-Tracker.
