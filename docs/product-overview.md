# Product Overview

OpportunityOS is a personal tracker for students and fresh graduates who follow internships, jobs, hackathons, competitions, scholarships, research opportunities, fellowships, and career programs. It stores each opportunity with its deadline, requirements, and application status, and it highlights deadlines that are coming up.

## Who it is for

- Students and fresh graduates tracking several application windows at once.
- Each signed-in user has a private workspace. Opportunities, profile data, and application tasks are scoped to the signed-in account.

## Opportunity categories

| Value | Label |
| --- | --- |
| `INTERNSHIP` | Internship |
| `JOB` | Job |
| `HACKATHON` | Hackathon |
| `COMPETITION` | Competition |
| `SCHOLARSHIP` | Scholarship |
| `RESEARCH` | Research |
| `FELLOWSHIP` | Fellowship |
| `CAREER_PROGRAM` | Career program |

## Application statuses

| Value | Label | Meaning |
| --- | --- | --- |
| `DISCOVERED` | Discovered | Found, not yet acted on. Default for new records. |
| `SAVING` | Saving | Shortlisted to apply to. |
| `APPLIED` | Applied | Application submitted. |
| `INTERVIEWING` | Interviewing | In the interview process. |
| `OFFER` | Offer | Offer received. |
| `REJECTED` | Rejected | Application rejected. |
| `CLOSED` | Closed | Closed without a result. |

## Pages and user flows

| Route | Purpose |
| --- | --- |
| `/` | Dashboard: status counts, closing-soon and upcoming deadlines, top matches, eligibility summaries, skill gaps, application pipeline, weekly progress, and next actions. Requires sign-in. |
| `/login` | Sign-in page. Redirects to `/setup` when no account exists. |
| `/setup` | One-time creation of the first account. Closes after that. |
| `/opportunities` | Full list, sorted by deadline ascending with no-deadline items last. Filters by `category` and `status` through URL query parameters. Desktop table or card view; card layout on mobile. |
| `/opportunities/new` | Create form. Accepts an optional `sourceUrl` query parameter to pre-fill the source URL. |
| `/opportunities/import` | Paste a posting URL or raw text. A POST Server Action validates the input and renders the review form in place; the text never enters the URL. When AI extraction is enabled, extracted fields are pre-filled for review before saving. Links to batch import. |
| `/opportunities/import/batch` | Paste up to five links, processed one by one into a review queue. Duplicates, invalid links, and failures are marked individually; nothing is saved until each opportunity is submitted. |
| `/opportunities/[id]` | Detail view with all fields, recommendation breakdown, eligibility check, skill gap and preparation plan, application panel, status selector, optional cached AI fit summary, edit link, and two-step delete confirmation. |
| `/opportunities/[id]/edit` | Edit form, pre-filled from the stored record. |
| `/profile` | Extended profile: degree, college, graduation year, optional CGPA, skills, interests, career goals, location, remote preference, preferred categories, links, and resume details. |
| `/resume` | PDF resume upload and AI-assisted profile draft review (requires AI to be enabled). |
| `/recommendations` | Transparent ranked opportunity matches with score breakdown, reasons, and missing qualifications. |
| `/applications` | Application command center with lifecycle stages, notes, interviews, outcomes, preparation tasks, filters, and analytics. |
| `/manifest.webmanifest` | Web App Manifest, so the app can be installed as a standalone app. |

### Typical flow

1. Open `/opportunities/import`, paste a posting URL or its text, and continue. The handoff uses a POST Server Action, so the pasted text stays out of the URL.
2. Review and complete the pre-filled form at `/opportunities/new`, then save.
3. Track progress from the dashboard or list by changing the status on the detail page or in the list.
4. Watch the badges:
   - **Closing soon**: the deadline is within 7 days.
   - **Expired**: the deadline has passed and the status is still `DISCOVERED` or `SAVING`. Records in later statuses do not show this badge.

## Deadlines

- Each opportunity has an optional deadline and an IANA timezone (default `Asia/Kolkata`).
- Deadlines are entered as wall-clock time in the chosen timezone and stored as UTC. Display is formatted in that timezone, with a timezone label.
- An opportunity without a deadline shows "No deadline" and sorts after all dated items.

## Duplicate sources

`sourceUrl` is unique. Saving a second opportunity with the same URL shows "An opportunity with this Source URL already exists."

## Current limits

- AI resume parsing, import extraction (single and batch), and fit summaries are off by default and require server-side AI configuration.
- Eligibility, skill-gap, recommendation, fit score, and application analytics are deterministic rule-based helpers over saved fields; they do not fetch live postings. AI fit summaries are advisory text only.
- Deadline reminder emails are optional and stay inactive until a cron secret and Resend email settings are configured. The endpoint is `/api/reminders/deadlines`.
- Scanned or image-only PDF resumes cannot be parsed.
- A few verification gaps and open items are listed in [Known Issues](known-issues.md).
