# ReachForge methodology

## Approach

ReachForge guides a job seeker through one practical workflow: add a profile from a text-based resume, inspect explainable matches against a focused founder directory, prepare and edit a personalized introduction, and track the draft and any sandbox test. The MVP emphasizes a small, relevant directory and a complete workflow so the matching and review steps can be evaluated without pretending that founder contact or replies occurred.

## Data sourcing

The checked-in seed contains 20 Indian-market startups and 19 founder records. It is a manually curated demonstration sample spanning fintech, commerce, mobility, consumer products, travel, health, logistics, advertising, and other technology sectors. It is not an exhaustive list or a live market database. One startup, Pine Labs, has no corresponding founder row in the current seed. The directory uses the source URLs stored on each seed record; the URLs below reproduce those references and have not been revalidated as part of this local code audit.

| Startup | Seed source URL |
| --- | --- |
| Zerodha | <https://zerodha.com/about/> |
| Razorpay | <https://razorpay.com/ai-instructions/> |
| Meesho | <https://www.meesho.io/life> |
| Swiggy | <https://www.swiggy.com/corporate/profile-detail-page/> |
| PhonePe | <https://www.phonepe.com/about-us/> |
| Groww | <https://groww.in/about-us> |
| Nykaa | <https://www.nykaa.com/who_we_are> |
| Urban Company | <https://www.urbancompany.com/blog/esg-impact/governance> |
| Ather Energy | <https://www.atherenergy.com/about> |
| boAt | <https://www.boat-lifestyle.com/pages/board-of-directors> |
| Lenskart | <https://www.lenskart.com/corporate/about> |
| CRED | <https://cred.club/about> |
| Dream11 | <https://www.dreamsports.group/> |
| MakeMyTrip | <https://www.makemytrip.com/about-us> |
| Ola Electric | <https://www.olaelectric.com/about> |
| Policybazaar | <https://www.policybazaar.com/our-team/> |
| Delhivery | <https://www.delhivery.com/about-us.html> |
| Practo | <https://www.practo.com/company/leadership> |
| Pine Labs | <https://www.pinelabs.com/about> |
| InMobi | <https://www.inmobi.com/company/leadership/naveen-tewari> |

Each founder row also carries its own `source_url`:

| Founder | Seed source URL |
| --- | --- |
| Nithin Kamath (Zerodha) | <https://zerodha.com/about/> |
| Harshil Mathur (Razorpay) | <https://razorpay.com/investor-relations/documents/Razorpay_Draft_Abridged_Prospectus_Filing.pdf> |
| Vidit Aatrey (Meesho) | <https://www.meesho.io/life> |
| Sriharsha Majety (Swiggy) | <https://www.swiggy.com/corporate/profile-detail-page/> |
| Sameer Nigam (PhonePe) | <https://www.phonepe.com/apollo/investor-relations/phonepe-limited-updated-draft-red-herring-prospectus-1.pdf> |
| Lalit Keshre (Groww) | <https://groww.in/blog/about-groww-founders-journey-investors-and-more> |
| Falguni Nayar (Nykaa) | <https://www.nykaa.com/media/wysiwyg/uiTools/2025-8/Integrated-Annual-Report-2024-25.pdf> |
| Abhiraj Bhal (Urban Company) | <https://www.urbancompany.com/blog/esg-impact/governance> |
| Tarun Mehta (Ather Energy) | <https://media.atherenergy.com/Ather-Sustainability-Report-FY23-FY24-FY25.pdf> |
| Aman Gupta (boAt) | <https://www.boat-lifestyle.com/pages/board-of-directors> |
| Peyush Bansal (Lenskart) | <https://www.lenskart.com/corporate/about> |
| Kunal Shah (CRED) | <https://newsroom.cred.club/cred-yosemite-new-experiences-for-life-beyond-wealth/> |
| Harsh Jain (Dream11) | <https://www.dreamsports.group/media-and-blog/rising-bharat-summit-2024-speakers-meet-harsh-jain-the-man-who-dared-to-dream> |
| Deep Kalra (MakeMyTrip) | <https://www.makemytrip.com/about-us> |
| Bhavish Aggarwal (Ola Electric) | <https://www.olaelectric.com/investor-relations/directors-profile> |
| Yashish Dahiya (Policybazaar) | <https://www.policybazaar.com/our-team/> |
| Sahil Barua (Delhivery) | <https://www.delhivery.com/uploads/2025/08/Annual_Report_FY25.pdf> |
| Shashank ND (Practo) | <https://www.practo.com/company/leadership> |
| Naveen Tewari (InMobi) | <https://www.inmobi.com/company/leadership/naveen-tewari> |

These references support the descriptive fields in `src/lib/startup-seed.ts`; the application does not scrape or refresh the linked pages. Company-stage values and careers URLs are empty in the present seed. Public facts can change, so a maintained directory would need dated source review and a correction process.

## Email-finding method

Founder email addresses are not fabricated. The seed leaves all founder email fields empty and marks them `unknown`; the application does not fetch them for drafting or delivery. The test-email route uses only the server-configured `TEST_EMAIL_TO` address and rejects a different browser-supplied recipient. It accepts only the configured Mailtrap Sandbox or Ethereal SMTP host/port combinations. This is a test-inbox workflow, not a complete email discovery or verification system, and it cannot send to founders.

A future production process could review public business contact pages and official company domains, retain the source and date for each candidate address, and verify deliverability and permitted use before making an address available. Any such feature would need user consent, suppression controls, and clear provenance; none of it is implemented here.

## Matching and personalisation

The deterministic matcher in `src/lib/matching.ts` uses five categories:

| Category | Weight |
| --- | ---: |
| Skills | 40% |
| Work experience | 25% |
| Education | 10% |
| Projects | 15% |
| Professional interests | 10% |

Text is Unicode-normalized, lowercased, punctuation-normalized, and whitespace-collapsed. Duplicate skills are removed before skill scoring. Skills use exact normalized phrase hits across available founder and company fields. Education is compared by exact normalized phrases against sourced founder-background text, and is not scored when that evidence is unavailable. Work experience, projects, and interests use overlap of informative, deduplicated tokens against the available role, company, industry, description, founder background, and stage fields; this is lexical matching, not semantic or embedding-based matching.

Within each available category, the score is the percentage of usable profile evidence terms found in the directory text. The overall result is the weighted average of available category scores, rescaled by the sum of their weights back to 0–100. Missing profile sections and unavailable directory details are omitted from the denominator rather than counted as failures. A zero means comparable information was present but no overlap was found; no score means there was not enough comparable information. Match reasons use the actual profile terms and directory fields behind the score, or state that evidence was unavailable. Email drafts reuse the saved profile, selected founder/company details, and these match reasons; a deterministic template requires supported profile facts and remains editable. No LLM scores matches or generates the email draft.

## Tools and AI used

- OpenAI Codex assisted with implementation and documentation.
- Optional local Ollama can turn extracted resume text into structured profile JSON. The route restricts its endpoint to loopback addresses and uses a configurable local model name (default `llama3.2`). Resume text is treated as untrusted input. If Ollama is unavailable, a deterministic fallback detects a plausible name, email, and known skills; the remaining fields can be edited manually.
- PDF text extraction uses the open-source `pdf-parse` package. Only the first 20 pages are parsed, with a text limit; scanned PDFs without extractable text are rejected. Uploaded PDFs are processed in memory and are not stored as public files.
- The email draft generator and matching engine are deterministic TypeScript code. Nodemailer is restricted to sandbox test delivery.
- No paid AI API, external AI endpoint, vector database, web scraper, or email discovery service is used.

## Tech stack and architecture

ReachForge uses Next.js App Router, React, and TypeScript for pages and server route handlers. The responsive interface uses project CSS and Lucide icons. Supabase stores the seeded directory, one fixed demo profile, skills, email drafts, and outreach records. Directory reads use the Supabase JavaScript client with the publishable key; profile, draft, and outreach server routes use narrowly scoped REST requests with the server-only service-role key. SQL migrations define the schema, profile-save function, and draft-to-outreach synchronization. `scripts/seed.ts` upserts the static seed data.

PDF extraction runs in a Node route, optionally calls local Ollama, and returns an editable profile draft. Draft generation runs on the server from saved profile/directory data. Test delivery uses Nodemailer with sandbox-only host validation and the fixed test recipient. When Supabase is absent, the app provides the local directory preview and browser-local email draft/outreach status persistence; profile persistence and test delivery require configuration.

## Costs

These are planning estimates, not vendor quotes:

| Component | MVP cost expectation |
| --- | --- |
| ReachForge source and local development tools | ₹0 for the open-source/local stack; excludes the developer's computer, network, and electricity |
| Supabase | The free tier may be sufficient for a small demo if current project, database, storage, and usage limits are met. Confirm current limits before use. |
| Vercel | The free tier may be sufficient for a small preview if current framework, build, and usage limits are met. Confirm eligibility and limits before deployment. |
| Ollama | No API charge for local inference; requires compatible local hardware, disk space, and electricity. |
| Mailtrap Sandbox or Ethereal | Sandbox/testing options may be available at no cost subject to current plan and account limits. Confirm limits and inbox behavior directly with the provider. |
| Paid AI APIs | Not required by this implementation. |

A future production service could add costs for hosting, database capacity, monitored email infrastructure, contact verification, and support. Those costs depend on scale and providers and are not estimated here.

## Limitations and trade-offs

- The curated directory contains 20 startups and 19 founder records; it is a fixed sample, not a comprehensive or frequently refreshed database.
- The app has no authentication or multi-user isolation. A fixed demo profile ID is shared by the application; do not store real personal data in a shared deployment.
- Hosted Supabase has not been configured or tested for this handoff. Apply all migrations and load the seed before relying on database persistence.
- SMTP sandbox credentials and delivery have not been configured or tested in a real provider inbox. Automated tests stub delivery. No real founder email sending exists.
- Founder email and LinkedIn values are empty in the seed. No email discovery or verification system is implemented.
- Resume processing supports text-based PDFs. Scanned PDFs without extractable text are rejected; OCR is not included. The parser handles only the first 20 pages and caps extracted text.
- Ollama is optional, local-only, and can return incomplete extraction; extracted results need user review. The deterministic fallback only recognizes basic fields and a fixed skill vocabulary.
- Matching quality depends on the resume and sparse public founder/company descriptions. Lexical overlap can miss valid relationships or produce broad matches; explanations expose the evidence but do not guarantee fit.
- Browser-local drafts and statuses are tied to one browser profile and can be cleared with browser storage. They do not synchronize across devices or support test sends.
- There is no reply detection, open tracking, automated outreach scheduling, bulk sending, or proof that a founder was contacted.
- The app has not been deployed or tested as a hosted service. Git status/history could not be inspected in the provided workspace because it contains no `.git` directory.

## Beyond the product (brownie points)

Practical future work, explicitly not implemented, includes expanding and periodically reviewing the startup dataset through permitted, documented sources; building a sourced and verified business-contact workflow; adding authentication and per-user database policies; improving matching with user feedback while keeping reasons inspectable; adding consent, contact-verification, and suppression controls; and adding user-controlled outreach analytics that distinguish drafts, sandbox tests, and confirmed real-world outcomes. Production email delivery would require a separately reviewed safety, privacy, and compliance design.
