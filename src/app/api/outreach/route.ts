import { DEMO_PROFILE_ID } from "@/lib/profile";
import { profileDatabaseConfig } from "@/lib/profile-store";
import { isManualOutreachStatus, type OutreachRecord } from "@/lib/outreach";

export const runtime = "nodejs";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const headers = (key: string) => ({ apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" });

export async function GET() {
  const db = profileDatabaseConfig();
  if (!db) return Response.json({ configured: false, records: [], draftsCount: null, testSentCount: null });
  try {
    const [recordsResponse, draftsResponse] = await Promise.all([
      fetch(`${db.url}/rest/v1/outreach?select=id,email_draft_id,founder_id,status,created_at,updated_at,founder:founders(full_name,startup:startups(name)),draft:email_drafts!inner(subject,profile_id)&draft.profile_id=eq.${DEMO_PROFILE_ID}&order=updated_at.desc`, { headers: headers(db.key), cache: "no-store" }),
      fetch(`${db.url}/rest/v1/email_drafts?profile_id=eq.${DEMO_PROFILE_ID}&select=id`, { headers: headers(db.key), cache: "no-store" }),
    ]);
    if (!recordsResponse.ok || !draftsResponse.ok) throw new Error("Outreach data unavailable");
    const records = await recordsResponse.json() as OutreachRecord[];
    const drafts = await draftsResponse.json() as unknown[];
    return Response.json({ configured: true, records, draftsCount: drafts.length, testSentCount: records.filter(record => record.status === "test_sent").length });
  } catch {
    return Response.json({ error: "Outreach data could not be loaded. Apply the Phase 6 outreach migration and check Supabase." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Cross-origin outreach updates are not allowed." }, { status: 403 });
  const db = profileDatabaseConfig();
  if (!db) return Response.json({ error: "Outreach status changes require Supabase. Local statuses are stored in this browser." }, { status: 503 });
  let input: { draft_id?: unknown; status?: unknown };
  try { input = await request.json() as typeof input; }
  catch { return Response.json({ error: "Outreach update could not be read." }, { status: 400 }); }
  if (typeof input.draft_id !== "string" || !uuidPattern.test(input.draft_id) || !isManualOutreachStatus(input.status)) {
    return Response.json({ error: "Choose a saved draft and a manual status of Replied or Archived." }, { status: 400 });
  }
  try {
    const draftResponse = await fetch(`${db.url}/rest/v1/email_drafts?id=eq.${input.draft_id}&profile_id=eq.${DEMO_PROFILE_ID}&select=id`, { headers: headers(db.key), cache: "no-store" });
    if (!draftResponse.ok || (await draftResponse.json() as unknown[]).length !== 1) return Response.json({ error: "Draft not found for the demo profile." }, { status: 404 });
    const response = await fetch(`${db.url}/rest/v1/outreach?email_draft_id=eq.${input.draft_id}&select=id,email_draft_id,founder_id,status,created_at,updated_at,founder:founders(full_name,startup:startups(name)),draft:email_drafts(subject)`, {
      method: "PATCH", headers: { ...headers(db.key), Prefer: "return=representation" },
      body: JSON.stringify({ status: input.status, updated_at: new Date().toISOString() }), cache: "no-store",
    });
    if (!response.ok) throw new Error("Status update failed");
    const records = await response.json() as OutreachRecord[];
    if (!records[0]) return Response.json({ error: "Outreach record not found. Re-save the related draft." }, { status: 404 });
    return Response.json({ record: records[0] });
  } catch {
    return Response.json({ error: "Outreach status could not be updated." }, { status: 503 });
  }
}
