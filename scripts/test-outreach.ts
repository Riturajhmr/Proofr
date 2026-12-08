import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { calculateDashboardMetrics, isManualOutreachStatus, mergeUniqueOutreachRecords, outreachFromDraft, sendTestAndTrack, updateOutreachStatus, type OutreachRecord } from "../src/lib/outreach";
import { POST as sendTestRoute } from "../src/app/api/email-drafts/send-test/route";
import { PATCH as updateOutreachRoute } from "../src/app/api/outreach/route";

async function main() {
  const base = outreachFromDraft({ id: "draft-1", founder_id: "founder-1", subject: "An introduction", status: "ready" }, "ready_to_test", { full_name: "Founder One", startup: { name: "Example" } });
  const duplicate = { ...base, status: "test_sent" as const, updated_at: "2026-12-07T02:00:00.000Z" };
  const merged = mergeUniqueOutreachRecords([base], duplicate);
  assert.equal(merged.length, 1, "same draft must have one tracker record");
  assert.equal(merged[0].status, "test_sent");
  assert.equal(isManualOutreachStatus("replied"), true);
  assert.equal(isManualOutreachStatus("archived"), true);
  assert.equal(isManualOutreachStatus("test_sent"), false, "clients cannot manually mark a test sent");

  let updatedStatus = "";
  const successful = await sendTestAndTrack("draft-1", async () => "mock-delivered", async (_id, status) => { updatedStatus = status; return true; });
  assert.equal(successful.tracked, true);
  assert.equal(updatedStatus, "test_sent");
  let updatedAfterFailure = false;
  await assert.rejects(() => sendTestAndTrack("draft-1", async () => { throw new Error("SMTP failure"); }, async () => { updatedAfterFailure = true; return true; }));
  assert.equal(updatedAfterFailure, false, "failed delivery must not update outreach");
  assert.deepEqual(await sendTestAndTrack("draft-1", async () => undefined, async () => { throw new Error("DB unavailable"); }), { tracked: false });

  const dashboard = calculateDashboardMetrics({ founderCount: 19, profileAvailable: true, matchScores: [90, 0, null], draftsCount: 2, outreach: [base, duplicate] });
  assert.deepEqual(dashboard, { founderCount: 19, matchingFounderCount: 1, draftsCount: 2, testSentCount: 1 });
  assert.equal(calculateDashboardMetrics({ founderCount: 19, profileAvailable: false, matchScores: [], draftsCount: null, outreach: null }).matchingFounderCount, null);
  assert.equal(calculateDashboardMetrics({ founderCount: 19, profileAvailable: true, matchScores: [80], draftsCount: 1, outreach: null }).testSentCount, null);

  let patched = false;
  const update = await updateOutreachStatus({ url: "https://demo.supabase.co", key: "server-key" }, "draft-1", "test_sent", async (_input, init) => {
    patched = init?.method === "PATCH" && JSON.parse(String(init.body)).status === "test_sent";
    return Response.json([{ id: "tracker-1" }]);
  });
  assert.equal(update, true); assert.equal(patched, true);
  assert.equal(await updateOutreachStatus({ url: "https://demo.supabase.co", key: "server-key" }, "draft-1", "test_sent", async () => Response.json([])), false);

  const oldEnv = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY, smtpHost: process.env.SMTP_HOST, smtpPort: process.env.SMTP_PORT, smtpUser: process.env.SMTP_USER, smtpPassword: process.env.SMTP_PASSWORD, smtpFrom: process.env.SMTP_FROM, testTo: process.env.TEST_EMAIL_TO };
  process.env.SUPABASE_URL = "https://demo.supabase.co"; process.env.SUPABASE_SERVICE_ROLE_KEY = "server-key";
  for (const name of ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM", "TEST_EMAIL_TO"]) delete process.env[name];
  try {
    const blocked = await sendTestRoute(new Request("http://localhost/api/email-drafts/send-test", { method: "POST", headers: { "Content-Type": "application/json", origin: "http://localhost" }, body: JSON.stringify({ draft_id: "00000000-0000-4000-8000-000000000010" }) }));
    assert.equal(blocked.status, 503, "test sending without SMTP config must be blocked");
    const forbiddenStatus = await updateOutreachRoute(new Request("http://localhost/api/outreach", { method: "PATCH", headers: { "Content-Type": "application/json", origin: "http://localhost" }, body: JSON.stringify({ draft_id: "00000000-0000-4000-8000-000000000010", status: "test_sent" }) }));
    assert.equal(forbiddenStatus.status, 400, "status endpoint must reject client-set test status");
  } finally {
    if (oldEnv.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = oldEnv.url;
    if (oldEnv.key === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = oldEnv.key;
    for (const [name, value] of [["SMTP_HOST", oldEnv.smtpHost], ["SMTP_PORT", oldEnv.smtpPort], ["SMTP_USER", oldEnv.smtpUser], ["SMTP_PASSWORD", oldEnv.smtpPassword], ["SMTP_FROM", oldEnv.smtpFrom], ["TEST_EMAIL_TO", oldEnv.testTo]] as [string, string | undefined][]) { if (value === undefined) delete process.env[name]; else process.env[name] = value; }
  }

  const migration = await readFile(new URL("../supabase/migrations/20261207020000_outreach_tracking.sql", import.meta.url), "utf8");
  assert.match(migration, /unique index if not exists outreach_email_draft_id_unique/);
  assert.match(migration, /delete from public\.outreach where email_draft_id = old\.id/);
  assert.match(migration, /after insert or update of founder_id, subject, body/);
  const second = { ...base, id: "draft-2", email_draft_id: "draft-2" };
  const testRows: OutreachRecord[] = [base, second];
  assert.equal(mergeUniqueOutreachRecords(testRows, base).length, 2, "separate draft IDs remain separate");
  console.log("Outreach checks passed: status rules, draft sync uniqueness/deletion, test-send transitions, failure safety, dashboard metrics, and manual statuses.");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
