# Product Overview

OpportunityOS is a personal tracker for students and fresh graduates who follow internships, jobs, hackathons, and competitions. It stores each opportunity with its deadline, requirements, and application status, and it highlights deadlines that are coming up.

## Who it is for

- Students and fresh graduates tracking several application windows at once.
- Single-user use today. The app has no accounts or sharing (see [Known Issues](known-issues.md), KI-3).

## Opportunity categories

| Value | Label |
| --- | --- |
| `INTERNSHIP` | Internship |
| `JOB` | Job |
| `HACKATHON` | Hackathon |
| `COMPETITION` | Competition |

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
| `/` | Dashboard: total count, counts by status, deadlines closing within 7 days, the next five deadlines. Requires sign-in. |
| `/login` | Sign-in page. Redirects to `/setup` when no account exists. |
| `/setup` | One-time creation of the first account. Closes after that. |
| `/opportunities` | Full list, sorted by deadline ascending with no-deadline items last. Filters by `category` and `status` through URL query parameters. Desktop table or card view; card layout on mobile. |
| `/opportunities/new` | Create form. Accepts an optional `sourceUrl` query parameter to pre-fill the source URL. |
| `/opportunities/import` | Paste a posting URL or raw text. A POST Server Action validates the input and renders the review form in place; the text never enters the URL. No automatic extraction yet. |
| `/opportunities/[id]` | Detail view with all fields, status selector, edit link, and two-step delete confirmation. |
| `/opportunities/[id]/edit` | Edit form, pre-filled from the stored record. |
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

- No authentication, accounts, or per-user data.
- No AI extraction: the import page only passes text through to the form.
- Several verified defects affect the dashboard, the list, and the detail page. See [Known Issues](known-issues.md).
