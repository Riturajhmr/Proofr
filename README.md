# ReachForge

ReachForge is a functional local demo for job seekers exploring relevant founders at Indian-market startups. It brings together a sourced sample directory, resume-based profile editing, explainable founder matching, editable email drafts, sandbox-only test sending, and draft activity tracking. Hosted services are not configured by default; the local preview works without them.

See [docs/METHODOLOGY.md](docs/METHODOLOGY.md) for the data references, matching method, architecture, costs, limitations, and future work. See [docs/SUBMISSION.md](docs/SUBMISSION.md) for the submission summary.

## Main features

- Dashboard with directory, profile-match, saved-draft, and test-send metrics. Unavailable values are shown as unavailable.
- My Profile accepts text-based PDF resumes up to 5 MB. It extracts text in memory, optionally asks local Ollama for structured JSON, and otherwise uses a deterministic basic extraction fallback. Extracted fields remain editable.
- Discover Founders ranks the fixed seed directory using saved profile evidence and explains the match. The score is deterministic and does not use an LLM.
- Founder detail pages show directory facts and match evidence.
- Email Campaigns creates, edits, saves, and deletes drafts. Draft text is generated deterministically from the saved profile and available founder/company facts.
- Test email delivery can target only the configured test inbox through the Mailtrap Sandbox or Ethereal SMTP host/port allow-list. The UI confirms the destination. Founder email fields are not delivery recipients.
- Outreach Tracker associates a record with each saved draft. **Test sent** means a sandbox message was delivered to `TEST_EMAIL_TO`, not that a founder was contacted. **Replied** and **Archived** are manually maintained; there is no reply or open tracking.
- When Supabase is not available, directory preview data and browser-local drafts/statuses support an offline demo. Local data is limited to that browser.

## Architecture

The UI uses Next.js App Router, React, TypeScript, project CSS, and Lucide icons. Server route handlers process PDFs, read/save the fixed demo profile, generate drafts, manage draft/outreach records, and deliver test-only mail. Supabase stores the directory, demo profile, skills, email drafts, and outreach. Public-key reads are restricted by database grants; service-role requests stay in server code. SQL migrations define the schema and synchronization triggers. `scripts/seed.ts` upserts the directory seed.

PDF extraction uses `pdf-parse`; only the first 20 pages are parsed and extracted text is capped. Local Ollama is optional and restricted to loopback addresses. Email draft generation and founder scoring are deterministic TypeScript. Nodemailer delivery accepts only the sandbox SMTP endpoints documented below.

## Local setup

Requirements: Node.js 20 or newer and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). With placeholder environment values, the app uses the local directory preview. Profile saving, Supabase draft persistence, and sandbox sending require real service configuration. Keep `.env.local` private; `.gitignore` excludes `.env*` while allowing `.env.example`.

## Environment variables

| Variable | Use | Notes |
| --- | --- | --- |
| `SUPABASE_URL` | Directory, profile, draft, outreach routes | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Directory reads | Public/publishable key, subject to database grants and RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Server profile/draft/outreach routes and seed script | Private; bypasses RLS. Never use a `NEXT_PUBLIC_` prefix or expose it in browser code. |
| `OLLAMA_URL` | Optional resume extraction | Defaults to `http://127.0.0.1:11434`; only loopback URLs are accepted |
| `OLLAMA_MODEL` | Optional resume extraction | Defaults to `llama3.2` |
| `SMTP_HOST`, `SMTP_PORT` | Server test-send route | Only `sandbox.smtp.mailtrap.io` on 2525/587 or `smtp.ethereal.email` on 465/587 is accepted |
| `SMTP_USER`, `SMTP_PASSWORD` | Server test-send route | Sandbox account credentials only; keep private |
| `SMTP_FROM` | Server test-send route | Sender identity configured for the sandbox account |
| `TEST_EMAIL_TO` | Server test-send route | The only permitted delivery recipient; set it to your own test inbox |

The supplied `.env.example` has placeholders and safe sample sandbox host/port values; it contains no project key, account credential, or personal inbox.

## Supabase migrations and seed data

For persistent profile, draft, and outreach data:

1. Create a Supabase project and set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.
2. Install or invoke the Supabase CLI, authenticate, and link the project:

   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   ```

3. Apply all three migrations in `supabase/migrations/` in timestamp order:

   ```bash
   npx supabase db push --remote
   ```

4. Seed or refresh the 20 startup and 19 founder records:

   ```bash
   npm run seed
   ```

Seed records use stable website and startup/founder keys, so rerunning the seed upserts existing records. Founder emails and LinkedIn URLs are empty in the seed. Public API roles cannot read founder email or private profile tables. The service-role key is used only on server routes and by the seed script.

## Optional Ollama resume extraction

Install Ollama locally, download a model (for example `ollama pull llama3.2`), then set `OLLAMA_URL` and `OLLAMA_MODEL` if the defaults differ. No API key or paid AI API is required. If Ollama is unavailable or returns unusable output, the application falls back to basic deterministic name/email/known-skill extraction and prompts the user to review and complete the profile. Scanned PDFs without extractable text are not OCR-processed.

## Test email sandbox

Test sending is disabled until Supabase and all SMTP/test-recipient variables are configured. Use a Mailtrap Sandbox inbox or an Ethereal test account and set `TEST_EMAIL_TO` to the inbox you control. The server ignores founder addresses, rejects a different client-supplied recipient, and allows only the sandbox host/port pairs listed above. The UI shows the configured inbox and requires confirmation before a send.

**This is not founder outreach.** No founder email is fabricated or used as a recipient. A **Test sent** tracker status means only that the configured sandbox accepted a test message. Do not configure a real SMTP provider; the application intentionally rejects non-sandbox hosts. No actual SMTP sandbox delivery has been verified for this handoff.

## Tests and quality checks

```bash
npm run build
npm run lint
npm run typecheck
npm run test:profile
npm run test:matching
npm run test:email
npm run test:outreach
```

The profile, matching, email, and outreach suites use generated fixtures and mocked API/mail delivery for their integration checks. They do not send real email or prove that a hosted Supabase project is configured correctly.

## Demo limitations and security

- The app has one fixed demo profile ID and no authentication or per-user isolation. Do not store real personal resumes in a shared or hosted instance.
- Hosted Supabase, hosted deployment, and sandbox email credentials are not configured or verified. Apply migrations and seed data before relying on persistence.
- The directory is a static sample of 20 startups and 19 founder records. It is not scraped or refreshed at runtime; source links and details may change.
- Matching is lexical and depends on sparse resume and founder/company text. It can miss meaningful relationships and does not imply a personal connection or guaranteed fit.
- PDF parsing is limited to text extraction and the first 20 pages; OCR is not included. Uploaded files are processed in memory and not saved to public storage.
- Local fallback drafts and statuses stay in one browser and can be removed with browser data.
- No founder-contact delivery, bulk sending, scheduling, reply detection, open tracking, or automated email discovery is implemented.
- Review `.env.example` before configuration. Keep service-role and SMTP credentials server-side and never commit `.env.local`.

## Methodology and submission

- [Methodology](docs/METHODOLOGY.md)
- [Submission note](docs/SUBMISSION.md)
