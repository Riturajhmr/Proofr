import { DEMO_PROFILE_ID } from "@/lib/profile";
import { profileDatabaseConfig } from "@/lib/profile-store";
import { getTestSmtpConfig } from "@/lib/test-email";

export const runtime = "nodejs";
type DraftInput = { draft_id?: unknown; founder_id?: unknown; subject?: unknown; body?: unknown };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function dbHeaders(key: string, prefer?: string) {
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) };
}

export async function GET() {
  const db = profileDatabaseConfig();
  const smtp = getTestSmtpConfig(process.env);
  if (!db) return Response.json({ configured: false, drafts: [], testMode: { available: false, recipient: null, message: "Drafts are saved in this browser only. Configure Supabase and a sandbox SMTP inbox to enable database drafts and test sends." } });
  try {
    const response = await fetch(`${db.url}/rest/v1/email_drafts?profile_id=eq.${DEMO_PROFILE_ID}&select=id,founder_id,subject,body,status,created_at,updated_at&order=updated_at.desc`, { headers: dbHeaders(db.key), cache: "no-store" });
    if (!response.ok) throw new Error("Drafts could not be loaded.");
    return Response.json({ configured: true, drafts: await response.json(), testMode: {
      available: Boolean(smtp), recipient: smtp?.recipient ?? null,
      message: smtp ? "Test SMTP sandbox is configured." : "Configure Mailtrap Sandbox or Ethereal SMTP and TEST_EMAIL_TO to enable sending.",
    } });
  } catch {
    return Response.json({ error: "Saved drafts could not be loaded. Check the Supabase connection and Phase 1 schema." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Cross-origin draft changes are not allowed." }, { status: 403 });
  const db = profileDatabaseConfig();
  if (!db) return Response.json({ error: "Supabase is not configured. Save this draft in local demo mode or configure Supabase for database persistence." }, { status: 503 });
  let input: DraftInput;
  try { input = await request.json() as DraftInput; }
  catch { return Response.json({ error: "Draft data could not be read." }, { status: 400 }); }
  if (typeof input.founder_id !== "string" || !uuidPattern.test(input.founder_id) ||
      typeof input.subject !== "string" || !input.subject.trim() || input.subject.length > 180 ||
      typeof input.body !== "string" || !input.body.trim() || input.body.length > 12_000) {
    return Response.json({ error: "Select a listed founder and provide a subject and message under 12,000 characters." }, { status: 400 });
  }
  const row = { founder_id: input.founder_id, profile_id: DEMO_PROFILE_ID, subject: input.subject.trim(), body: input.body.trim(), status: "draft" };
  try {
    const founderCheck = await fetch(`${db.url}/rest/v1/founders?id=eq.${input.founder_id}&select=id`, { headers: dbHeaders(db.key), cache: "no-store" });
    if (!founderCheck.ok || (await founderCheck.json() as unknown[]).length !== 1) return Response.json({ error: "Choose a founder from the saved directory." }, { status: 400 });
    let response: Response;
    if (input.draft_id !== undefined) {
      if (typeof input.draft_id !== "string" || !uuidPattern.test(input.draft_id)) return Response.json({ error: "Invalid draft ID." }, { status: 400 });
      const existing = await fetch(`${db.url}/rest/v1/email_drafts?id=eq.${input.draft_id}&profile_id=eq.${DEMO_PROFILE_ID}&select=id`, { headers: dbHeaders(db.key), cache: "no-store" });
      if (!existing.ok || (await existing.json() as unknown[]).length !== 1) return Response.json({ error: "Draft not found for the demo profile." }, { status: 404 });
      response = await fetch(`${db.url}/rest/v1/email_drafts?id=eq.${input.draft_id}&profile_id=eq.${DEMO_PROFILE_ID}&select=id,founder_id,subject,body,status,created_at,updated_at`, {
        method: "PATCH", headers: dbHeaders(db.key, "return=representation"), body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }), cache: "no-store",
      });
    } else {
      response = await fetch(`${db.url}/rest/v1/email_drafts?select=id,founder_id,subject,body,status,created_at,updated_at`, {
        method: "POST", headers: dbHeaders(db.key, "return=representation"), body: JSON.stringify(row), cache: "no-store",
      });
    }
    if (!response.ok) throw new Error("Draft could not be saved.");
    const saved = (await response.json() as unknown[])[0];
    return Response.json({ draft: saved });
  } catch {
    return Response.json({ error: "Draft could not be saved. Confirm the email_drafts schema and Supabase connection." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Cross-origin draft changes are not allowed." }, { status: 403 });
  const db = profileDatabaseConfig();
  if (!db) return Response.json({ error: "Database draft deletion is unavailable in local demo mode." }, { status: 503 });
  let draftId: unknown;
  try { draftId = (await request.json() as { draft_id?: unknown }).draft_id; }
  catch { return Response.json({ error: "Draft ID is required." }, { status: 400 }); }
  if (typeof draftId !== "string" || !uuidPattern.test(draftId)) return Response.json({ error: "Invalid draft ID." }, { status: 400 });
  try {
    const response = await fetch(`${db.url}/rest/v1/email_drafts?id=eq.${draftId}&profile_id=eq.${DEMO_PROFILE_ID}`, { method: "DELETE", headers: dbHeaders(db.key, "return=minimal"), cache: "no-store" });
    if (!response.ok) throw new Error("Could not delete.");
    return Response.json({ deleted: true });
  } catch {
    return Response.json({ error: "Draft could not be deleted." }, { status: 503 });
  }
}
