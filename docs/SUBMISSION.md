# ReachForge submission note

**Project name:** ReachForge

**Description:** A local demo that lets a job seeker build a profile from a PDF resume, inspect explainable matches against a small Indian startup/founder directory, prepare editable email drafts, send only to a configured sandbox inbox, and track draft/test status.

**Current status:** Local implementation verified with build, lint, typecheck, and automated profile, matching, email, and outreach tests. Hosted deployment, hosted Supabase, and actual sandbox email delivery have not been verified.

**Seed data:** 20 startups and 19 founder records, confirmed from `src/lib/startup-seed.ts`.

**Founder email policy:** No founder email is invented or used as a delivery recipient. Founder email fields remain empty/unverified in the seed.

**Test email policy:** Test-inbox-only. The allow-listed SMTP route can send only to the server-configured `TEST_EMAIL_TO` inbox. “Test sent” does not mean that a founder was contacted.

**GitHub repository:** [GitHub repository URL not provided]

**Hosted application:** [Hosted application URL not provided]

**What works:** The local app, deterministic profile matching, resume text extraction, optional local Ollama extraction, editable draft workflow, browser-local fallback, and sandbox-only sending/tracking code. Automated delivery tests use a mock and do not send email.

**Still to configure:** Apply all Supabase migrations and seed the project for persistent profile/draft/outreach data. Add private sandbox SMTP credentials and a test inbox only if test delivery is needed. Configure a hosted deployment only if one is required; none is included or claimed here. Authentication and per-user isolation are not implemented.
