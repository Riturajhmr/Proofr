import assert from "node:assert/strict";
import { founderSeed, startupSeed } from "../src/lib/startup-seed";
import type { DirectoryFounder } from "../src/lib/directory";
import { EMPTY_PROFILE, type ProfileDraft } from "../src/lib/profile";
import { scoreFounder } from "../src/lib/matching";
import { generateEmailDraft } from "../src/lib/email-generator";
import { deliverTestMessage, getTestSmtpConfig, safeTestRecipient } from "../src/lib/test-email";
import { GET, POST, DELETE } from "../src/app/api/email-drafts/route";

const startups = new Map(startupSeed.map(item => [item.slug, item]));
const records: DirectoryFounder[] = founderSeed.map(item => {
  const startup = startups.get(item.startup_slug)!;
  return { id: item.startup_slug, startupId: item.startup_slug, name: item.full_name, role: item.designation, company: startup.name, industry: startup.industry, location: startup.location, score: null, why: startup.description, bio: startup.description, experience: item.professional_background, description: startup.description, skills: [], website: startup.website, linkedinUrl: null, sourceUrl: item.source_url, startupSourceUrl: startup.source_url, careersUrl: startup.careers_url, companyStage: startup.company_stage };
});
const founder = records.find(item => item.id === "razorpay")!;
const founderUuid = "5061a2f7-1df4-4ddb-9f03-430965d812ab";
const profile: ProfileDraft = {
  ...EMPTY_PROFILE, full_name: "Alex Sharma", email: "alex@example.com", skills: ["Fintech", "SQL"],
  projects: [{ project_name: "Merchant payments API", description: "Built a payments service for online merchants", technologies: ["SQL", "TypeScript"] }],
  professional_interests: ["payments"],
};

async function main() {
  const match = scoreFounder(founder, profile);
  const generated = generateEmailDraft(founder, profile, match);
  assert.equal(generated.subject, "Early-career opportunities at Razorpay");
  assert.ok(generated.wordCount >= 100 && generated.wordCount <= 150);
  assert.match(generated.body, /Fintech/);
  assert.match(generated.body, /Merchant payments API/);
  assert.ok(!/\b\d+%|\$\d|shared connection|we attended|we worked together/i.test(generated.body));
  assert.throws(() => generateEmailDraft(founder, EMPTY_PROFILE, scoreFounder(founder, EMPTY_PROFILE)), /Complete your name/);

  const limitedFounder = { ...founder, description: "", experience: null };
  const cautious = generateEmailDraft(limitedFounder, profile, scoreFounder(limitedFounder, profile));
  assert.ok(cautious.body.includes("Fintech"));
  assert.ok(!cautious.body.includes("payment service platform serving online businesses"));

  assert.equal(getTestSmtpConfig({}), null);
  const env = { SMTP_HOST: "sandbox.smtp.mailtrap.io", SMTP_PORT: "2525", SMTP_USER: "sandbox-user", SMTP_PASSWORD: "sandbox-pass", SMTP_FROM: "reachforge@test.invalid", TEST_EMAIL_TO: "owner@example.com" };
  const smtp = getTestSmtpConfig(env);
  assert.ok(smtp);
  assert.equal(safeTestRecipient(smtp, undefined), "owner@example.com");
  assert.throws(() => safeTestRecipient(smtp, "founder@razorpay.com"), /server-configured test inbox/);
  assert.throws(() => safeTestRecipient(smtp, "attacker@example.net"), /server-configured test inbox/);
  let deliveredTo = "";
  await deliverTestMessage(smtp, "Subject", "Body", undefined, async message => { deliveredTo = String(message.to); });
  assert.equal(deliveredTo, "owner@example.com");
  await deliverTestMessage(smtp, "Subject", "Body", "owner@example.com", async message => { deliveredTo = String(message.to); });
  assert.equal(deliveredTo, "owner@example.com");

  const originalFetch = globalThis.fetch;
  const oldEnv = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY };
  process.env.SUPABASE_URL = "https://demo.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-server-key";
  const draftId = "3d23e2f0-6904-4771-9ed0-4af2bf5a7711";
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes("/founders?")) return Response.json([{ id: founderUuid }]);
    if (url.includes("/email_drafts?") && init?.method === "DELETE") return new Response(null, { status: 204 });
    if (url.includes("/email_drafts?") && init?.method === "PATCH") return Response.json([{ id: draftId, founder_id: founderUuid, subject: "Edited", body: "Edited body", status: "draft" }]);
    if (url.includes("/email_drafts?") && init?.method === "POST") return Response.json([{ id: draftId, founder_id: founderUuid, subject: generated.subject, body: generated.body, status: "draft" }]);
    if (url.includes("/email_drafts?")) return Response.json([{ id: draftId, founder_id: founderUuid, subject: generated.subject, body: generated.body, status: "draft" }]);
    return Response.json([]);
  };
  try {
    const list = await GET();
    assert.equal((await list.json() as { drafts: unknown[] }).drafts.length, 1);
    const created = await POST(new Request("http://localhost/api/email-drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ founder_id: founderUuid, subject: generated.subject, body: generated.body, recipient: "founder@razorpay.com" }) }));
    assert.equal(created.status, 200);
    const edited = await POST(new Request("http://localhost/api/email-drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ draft_id: draftId, founder_id: founderUuid, subject: "Edited", body: "Edited body" }) }));
    assert.equal(edited.status, 200);
    const removed = await DELETE(new Request("http://localhost/api/email-drafts", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ draft_id: draftId }) }));
    assert.equal(removed.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
    if (oldEnv.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = oldEnv.url;
    if (oldEnv.key === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = oldEnv.key;
  }
  console.log("Email checks passed: personalized draft, insufficiency, cautious founder context, CRUD, missing SMTP, sandbox delivery, and recipient guards.");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
